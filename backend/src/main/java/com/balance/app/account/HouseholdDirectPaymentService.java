package com.balance.app.account;
import com.balance.app.service.*;
import com.balance.app.transaction.*;
import jakarta.validation.constraints.*;
import java.time.*;
import java.math.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class HouseholdDirectPaymentService {
 private final JdbcTemplate j;private final HouseholdBillingService bills;private final AccountRepository accounts;private final TransactionService transactions;private final TransactionRepository ledger;
 public HouseholdDirectPaymentService(JdbcTemplate j,HouseholdBillingService bills,AccountRepository accounts,TransactionService transactions,TransactionRepository ledger){this.j=j;this.bills=bills;this.accounts=accounts;this.transactions=transactions;this.ledger=ledger;}
 public record Input(@NotNull UUID templateId,@NotNull UUID accountId,@NotNull LocalDate date,@NotNull @DecimalMin(value="0",inclusive=false) @Digits(integer=17,fraction=2) BigDecimal expected){}
 public record View(UUID paymentId,UUID templateId,BigDecimal cashAmount,BigDecimal creditedAmount,BigDecimal excessAmount,LocalDate date){}
 private YearMonth month(String text){try{if(text==null||!text.matches("[0-9]{4}-(0[1-9]|1[0-2])")||text.startsWith("0000"))throw new Exception();return YearMonth.parse(text);}catch(Exception e){throw DomainException.invalid("Use month YYYY-MM");}}
 @Transactional(readOnly=true) public List<View> list(String text){var m=month(text);return j.query("select p.id,d.template_id,d.cash_amount,p.amount,p.operation_date from household_direct_payments d join household_bill_payments p on p.id=d.payment_id where p.month=? and p.cancelled_at is null order by p.created_at,p.id",(r,n)->new View(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getBigDecimal(3),r.getBigDecimal(4),r.getBigDecimal(3).subtract(r.getBigDecimal(4)),r.getObject(5,LocalDate.class)),m.atDay(1));}
 public View pay(String text,Input input,UUID key){
  var m=month(text);var today=LocalDate.now(ZoneId.of("Europe/Berlin"));if(key==null||input.date()==null||input.date().isAfter(today)||m.isAfter(YearMonth.from(today).plusMonths(24)))throw DomainException.invalid("Invalid payment date or month");
  bills.lock();
  String fingerprint="direct:"+text+":"+input.templateId()+":"+input.accountId()+":"+input.date()+":"+input.expected().stripTrailingZeros();
  try{fingerprint=java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(fingerprint.getBytes(java.nio.charset.StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}
  var prior=j.queryForList("select id,fingerprint,cancelled_at from household_bill_payments where request_key=?",key);
  if(!prior.isEmpty()){var old=prior.getFirst();if(!fingerprint.equals(old.get("fingerprint"))||old.get("cancelled_at")!=null)throw DomainException.conflict("Payment request already changed");return list(text).stream().filter(p->p.paymentId().equals(old.get("id"))).findFirst().orElseThrow();}
  if(list(text).stream().anyMatch(p->p.templateId().equals(input.templateId())))throw DomainException.conflict("Этот счёт уже оплачен.");
  bills.prepare(text);var rows=new ArrayList<>(bills.stored(m.atDay(1),m.atEndOfMonth()));
  var selected=rows.stream().filter(i->i.templateId().equals(input.templateId())).toList();if(selected.isEmpty()||selected.stream().anyMatch(i->i.iraPaid()||i.legacyTransactionId()!=null))throw DomainException.conflict("Счёт отсутствует или уже оплачен.");
  var cash=selected.stream().map(HouseholdBillingService.Item::amount).reduce(BigDecimal.ZERO,BigDecimal::add);if(cash.compareTo(Money.amount(input.expected(),true))!=0)throw DomainException.conflict("Сумма счёта изменилась. Обновите данные.");
  var remaining=BigDecimal.ZERO;for(var i:rows){if(i.mineRemaining()==null)throw DomainException.conflict("Укажите зарплаты за выбранный месяц.");remaining=remaining.add(i.mineRemaining());}
  var credit=cash.min(remaining);var a=accounts.lock(input.accountId()).orElseThrow(()->DomainException.missing("Account"));if(!a.isActive()||!a.getCurrency().equals("EUR"))throw DomainException.invalid("Выберите активный счёт EUR.");
  var id=UUID.randomUUID();j.update("insert into household_bill_payments(id,month,person,request_key,fingerprint,amount,account_id,operation_date) values(?,?,'MINE',?,?,?,?,?)",id,m.atDay(1),key,fingerprint,credit,input.accountId(),input.date());
  j.update("insert into household_direct_payments(payment_id,template_id,cash_amount) values(?,?,?)",id,input.templateId(),cash);
  var first=selected.getFirst();var movement=transactions.createScheduled(UUID.nameUUIDFromBytes(("direct-household:"+id).getBytes(java.nio.charset.StandardCharsets.UTF_8)),new TransactionDto.Write(TransactionType.EXPENSE,cash,"EUR",input.accountId(),null,first.categoryId(),FinanceScope.HOUSEHOLD,input.date(),"Полный счёт за "+text+": "+first.name(),TransactionStatus.CONFIRMED)).transaction();ledger.findById(movement.id()).orElseThrow().linkHouseholdPayment(id);ledger.flush();
  rows.sort(Comparator.comparing(i->!i.templateId().equals(input.templateId())));var left=credit;
  for(var i:rows){var part=i.mineRemaining().min(left);if(part.signum()>0){j.update("insert into household_bill_payment_parts(payment_id,item_id,amount) values(?,?,?)",id,i.id(),part);left=left.subtract(part);if(part.compareTo(i.mineRemaining())==0)j.update("update household_bill_items set mine_payment_id=? where id=?",id,i.id());}if(left.signum()==0)break;}
  for(var i:selected)j.update("update household_bill_items set ira_payment_id=? where id=?",id,i.id());
  return new View(id,input.templateId(),cash,credit,cash.subtract(credit),input.date());
 }
}
