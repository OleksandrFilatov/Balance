package com.balance.app.account;

import com.balance.app.service.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/money/budget")
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class MonthlyBudgetController {
 private final JdbcTemplate jdbc;private final AccountService accounts;private final MoneyPeriodService periods;private final IncomeForecastService incomes;
 public MonthlyBudgetController(JdbcTemplate jdbc,AccountService accounts,MoneyPeriodService periods,IncomeForecastService incomes){this.jdbc=jdbc;this.accounts=accounts;this.periods=periods;this.incomes=incomes;}
 public record Line(UUID id,String type,BigDecimal amount,LocalDate date,String description,String href,boolean editable){}
 public record View(String month,String currency,BigDecimal actualBalance,BigDecimal forecastClosing,BigDecimal income,BigDecimal expense,List<Line> operations){}
 @GetMapping public View get(@RequestParam String month,@RequestParam(defaultValue="EUR")String currency){
  YearMonth selected;try{selected=YearMonth.parse(month);if(!month.matches("[0-9]{4}-(0[1-9]|1[0-2])")||selected.getYear()<1)throw new Exception();}catch(Exception e){throw DomainException.invalid("Invalid budget month");}
  Money.currency(currency);var period=periods.get(month,currency);var today=LocalDate.now(ZoneId.of("Europe/Berlin"));
  String from=" from financial_effects e join financial_transactions t on t.id=e.id left join financial_transactions original on original.id=t.reversal_of left join household_bill_payments h on h.id=coalesce(t.household_payment_id,original.household_payment_id) where e.currency=? and e.status='CONFIRMED' and not e.deleted and e.type in ('INCOME','EXPENSE','DEBT_PRINCIPAL') and e.operation_date<=? and coalesce(t.budget_month,original.budget_month,h.month,date_trunc('month',e.operation_date)::date)=?";
  var totals=jdbc.queryForMap("select coalesce(sum(e.amount) filter(where e.type='INCOME'),0) income,coalesce(sum(e.amount) filter(where e.type in ('EXPENSE','DEBT_PRINCIPAL')),0) expense"+from,currency,today,selected.atDay(1));
  var lines=jdbc.query("select e.id,e.type,e.amount,e.operation_date,e.description,t.debt_id,t.household_payment_id,t.recurring_id"+from+" order by e.operation_date desc,e.id limit 200",(rs,n)->new Line(rs.getObject(1,UUID.class),rs.getString(2),rs.getBigDecimal(3),rs.getObject(4,LocalDate.class),rs.getString(5),rs.getObject(6)!=null?"/debts/"+rs.getObject(6):rs.getObject(7)!=null?"/household?month="+month:"/money?month="+month,rs.getObject(6)==null&&rs.getObject(7)==null&&rs.getObject(8)==null),currency,today,selected.atDay(1));
  var closing=period.mode().equals("CURRENT")?(period.complete()?period.overview().balance().add(incomes.total(selected,currency)).subtract(period.overview().mandatory()):null):period.overview().afterMandatory();
  return new View(month,currency,accounts.balances().totalsByCurrency().getOrDefault(currency,BigDecimal.ZERO),closing,(BigDecimal)totals.get("income"),(BigDecimal)totals.get("expense"),lines);
 }
}
