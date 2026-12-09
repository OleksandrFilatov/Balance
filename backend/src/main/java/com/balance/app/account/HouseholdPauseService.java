package com.balance.app.account;

import com.balance.app.service.*;
import jakarta.validation.constraints.*;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** An explicit agreement about future cost sharing, never a cash payment or a debt write-off. */
@Service
@Transactional
public class HouseholdPauseService {
 private final JdbcTemplate jdbc;
 public HouseholdPauseService(JdbcTemplate jdbc){this.jdbc=jdbc;}
 public record Change(@NotBlank String month,boolean paused,@PositiveOrZero long version){}
 public record View(String month,boolean paused,long version){}
 private static final BigDecimal ZERO=new BigDecimal("0.00");
 private YearMonth parse(String value){try{if(value==null||!value.matches("[0-9]{4}-(0[1-9]|1[0-2])")||value.startsWith("0000"))throw new IllegalArgumentException();return YearMonth.parse(value);}catch(Exception e){throw DomainException.invalid("Выберите месяц паузы.");}}
 public static boolean paused(JdbcTemplate j,YearMonth month){return j.queryForObject("select exists(select 1 from household_pause_periods where from_month<=? and (through_month is null or through_month>=?))",Boolean.class,month.atDay(1),month.atDay(1));}
 @Transactional(readOnly=true) public View get(String text){var month=parse(text);return new View(text,paused(jdbc,month),jdbc.queryForObject("select version from household_pause_state where id",Long.class));}
 public View change(Change request){
  var month=parse(request.month());var today=YearMonth.now(ZoneId.of("Europe/Berlin"));
  if(month.isBefore(today))throw DomainException.invalid("Пауза меняется только с текущего или будущего месяца.");
  jdbc.queryForList("select pg_advisory_xact_lock(?)",HouseholdBillingService.LOCK);
  var prior=get(request.month());Money.version(prior.version(),request.version());
  if(prior.paused()==request.paused())return prior;
  LocalDate until=null;
  if(!request.paused())until=jdbc.queryForObject("select through_month from household_pause_periods where from_month<=? and (through_month is null or through_month>=?)",LocalDate.class,month.atDay(1),month.atDay(1));
  var bound=until==null?LocalDate.of(9999,12,1):until;
  var paid=jdbc.queryForObject("select exists(select 1 from household_bill_payments where month between ? and ? and cancelled_at is null) or exists(select 1 from household_bill_items where month between ? and ? and not voided and (legacy_transaction_id is not null or mine_payment_id is not null or ira_payment_id is not null)) or exists(select 1 from household_bill_deferrals where month between ? and ? and amount>0)",Boolean.class,month.atDay(1),bound,month.atDay(1),bound,month.atDay(1),bound);
  if(paid)throw DomainException.conflict("За затронутые месяцы есть оплата или перенос. Сначала проверьте их.");
  if(request.paused()){
   jdbc.update("delete from household_pause_periods where from_month>=?",month.atDay(1));
   jdbc.update("insert into household_pause_periods(from_month) values(?)",month.atDay(1));
  }else{
   var from=jdbc.queryForObject("select from_month from household_pause_periods where from_month<=? and (through_month is null or through_month>=?)",LocalDate.class,month.atDay(1),month.atDay(1));
   if(from.equals(month.atDay(1)))jdbc.update("delete from household_pause_periods where from_month=?",from);
   else jdbc.update("update household_pause_periods set through_month=? where from_month=?",month.minusMonths(1).atDay(1),from);
  }
  // Only unpaid snapshots in the changed interval can be repriced; historical months and ledger entries stay intact.
  var cumulative=new HashMap<String,BigDecimal>();
  for(var row:jdbc.queryForList("select i.id,i.month,i.category_id,i.split,i.amount,coalesce(h.mine,0) income_mine,coalesce(h.ira,0) income_ira from household_bill_items i left join household_monthly_income h on h.month=i.month where i.month between ? and ? and not i.voided order by i.month,i.occurrence_date,i.id",month.atDay(1),bound)){
   var m=((java.sql.Date)row.get("month")).toLocalDate();var amount=(BigDecimal)row.get("amount");var key=m+":"+row.get("category_id")+":"+row.get("split");var before=cumulative.getOrDefault(key,ZERO);var after=before.add(amount);cumulative.put(key,after);
   var mine=paused(jdbc,YearMonth.from(m))?ZERO:row.get("split").equals("EQUAL")?HouseholdSplit.half(amount):HouseholdPlanService.share(after,(BigDecimal)row.get("income_mine"),(BigDecimal)row.get("income_ira"));
   if(mine!=null&&!paused(jdbc,YearMonth.from(m))&&row.get("split").equals("PROPORTIONAL"))mine=mine.subtract(HouseholdPlanService.share(before,(BigDecimal)row.get("income_mine"),(BigDecimal)row.get("income_ira")));
   jdbc.update("update household_bill_items set mine=?,ira=? where id=?",mine,mine==null?null:amount.subtract(mine),row.get("id"));
  }
  jdbc.update("update household_pause_state set version=version+1 where id");return get(request.month());
 }
}
