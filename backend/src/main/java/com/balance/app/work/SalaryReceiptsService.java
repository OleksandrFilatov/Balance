package com.balance.app.work;

import com.balance.app.account.SalaryScheduleService;
import com.balance.app.service.*;
import com.balance.app.transaction.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
@Transactional
public class SalaryReceiptsService {
 private final JdbcTemplate jdbc;private final TransactionService transactions;
 public SalaryReceiptsService(JdbcTemplate jdbc,TransactionService transactions){this.jdbc=jdbc;this.transactions=transactions;}
 public record Input(@NotBlank @Pattern(regexp="ADVANCE|FINAL") String part,@NotNull @DecimalMin(value="0",inclusive=false) @Digits(integer=17,fraction=2) BigDecimal amount,@NotNull LocalDate date,@NotNull UUID accountId,UUID existingTransactionId){}
 public record Receipt(UUID id,String part,BigDecimal amount,LocalDate date){}
 public record View(String month,BigDecimal advance,BigDecimal finalPay,BigDecimal total,List<Receipt> receipts){}
 private YearMonth month(String text){try{var m=YearMonth.parse(text);if(!text.matches("[0-9]{4}-(0[1-9]|1[0-2])")||m.getYear()<1)throw new IllegalArgumentException();return m;}catch(Exception e){throw DomainException.invalid("Use month YYYY-MM");}}
 @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
 public View get(String text){var m=month(text);var rows=jdbc.query("select t.id,s.part,t.amount,t.operation_date from salary_receipts s join financial_transactions t on t.id=s.transaction_id where s.work_month=? and not t.deleted and t.type='INCOME' and t.category_id=? and t.currency='EUR' and t.status='CONFIRMED' and t.operation_date<=(now() at time zone 'Europe/Berlin')::date order by t.operation_date,t.created_at,t.id",(rs,n)->new Receipt(rs.getObject(1,UUID.class),rs.getString(2),rs.getBigDecimal(3),rs.getObject(4,LocalDate.class)),m.atDay(1),SalaryScheduleService.SALARY_CATEGORY);
  var advance=rows.stream().filter(r->r.part().equals("ADVANCE")).map(Receipt::amount).reduce(new BigDecimal("0.00"),BigDecimal::add);var fin=rows.stream().filter(r->r.part().equals("FINAL")).map(Receipt::amount).reduce(new BigDecimal("0.00"),BigDecimal::add);return new View(text,advance,fin,advance.add(fin),rows);
 }
 public View record(String text,Input input,UUID key){
  var m=month(text);if(key==null||!Set.of("ADVANCE","FINAL").contains(input.part())||input.date().isBefore(m.atDay(1))||input.date().isAfter(LocalDate.now(ZoneId.of("Europe/Berlin"))))throw DomainException.invalid("Salary receipt requires an actual date in or after the work month");
  jdbc.queryForList("select pg_advisory_xact_lock(729145065)");
  var prior=jdbc.queryForList("select s.*,t.amount,t.operation_date,t.credit_account_id,t.deleted,t.status from salary_receipts s join financial_transactions t on t.id=s.transaction_id where request_key=?",key);
  if(!prior.isEmpty()){var p=prior.getFirst();if(input.existingTransactionId()!=null&&!input.existingTransactionId().equals(p.get("transaction_id"))||!p.get("work_month").equals(java.sql.Date.valueOf(m.atDay(1)))||!p.get("part").equals(input.part())||((BigDecimal)p.get("amount")).compareTo(input.amount())!=0||!p.get("operation_date").equals(java.sql.Date.valueOf(input.date()))||!p.get("credit_account_id").equals(input.accountId())||Boolean.TRUE.equals(p.get("deleted"))||!p.get("status").equals("CONFIRMED"))throw DomainException.conflict("Salary receipt already changed");return get(text);}
  UUID id;
  if(input.existingTransactionId()!=null){
   var old=transactions.get(input.existingTransactionId());
   if(jdbc.queryForObject("select count(*) from salary_receipts where transaction_id=?",Long.class,old.id())>0||old.type()!=TransactionType.INCOME||old.scope()!=FinanceScope.PERSONAL||!SalaryScheduleService.SALARY_CATEGORY.equals(old.categoryId())||!old.currency().equals("EUR")||old.debtId()!=null||old.recurringId()!=null||old.householdPaymentId()!=null)throw DomainException.conflict("Income cannot be assigned to this salary month");
   if(old.status()==TransactionStatus.CONFIRMED&&(old.amount().compareTo(input.amount())!=0||!old.creditAccountId().equals(input.accountId())||!old.operationDate().equals(input.date())))throw DomainException.conflict("Keep the recorded income amount, date and account");
   if(old.status()==TransactionStatus.PENDING)transactions.update(old.id(),new TransactionDto.Update(new TransactionDto.Write(TransactionType.INCOME,input.amount(),"EUR",null,input.accountId(),SalaryScheduleService.SALARY_CATEGORY,FinanceScope.PERSONAL,input.date(),old.description(),TransactionStatus.CONFIRMED),old.version()));
   id=old.id();
  }else id=transactions.create(key,new TransactionDto.Write(TransactionType.INCOME,input.amount(),"EUR",null,input.accountId(),SalaryScheduleService.SALARY_CATEGORY,FinanceScope.PERSONAL,input.date(),(input.part().equals("ADVANCE")?"Аванс за ":"Зарплата за ")+text,TransactionStatus.CONFIRMED)).transaction().id();
  jdbc.update("insert into salary_receipts(transaction_id,request_key,work_month,part) values(?,?,?,?)",id,key,m.atDay(1),input.part());return get(text);
 }
}
