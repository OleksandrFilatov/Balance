package com.balance.app.account;

import com.balance.app.budget.*;
import com.balance.app.service.*;
import com.balance.app.transaction.FinanceScope;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

/** Simple presentation of the existing personal monthly budget, never a bank movement. */
@Service
@Transactional
public class PersonalAllowanceService {
 private final BudgetService budgets;
 private final org.springframework.jdbc.core.JdbcTemplate jdbc;
 public PersonalAllowanceService(BudgetService budgets,org.springframework.jdbc.core.JdbcTemplate jdbc){this.budgets=budgets;this.jdbc=jdbc;}
 public record Save(@NotNull @DecimalMin("0") @Digits(integer=17,fraction=2) BigDecimal amount,@NotNull @PositiveOrZero Long version){}
 public record View(String month,boolean configured,BigDecimal amount,BigDecimal spent,BigDecimal remaining,BigDecimal percent,boolean exceeded,long version){}
 @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
 public View get(String month){
  var r=budgets.report(month,FinanceScope.PERSONAL,null);
  var spent=jdbc.queryForObject("select coalesce(sum(e.amount),0) from financial_effects e join financial_transactions t on t.id=e.id left join financial_transactions original on original.id=t.reversal_of where e.type='EXPENSE' and e.scope='PERSONAL' and e.currency='EUR' and e.status='CONFIRMED' and not e.deleted and e.operation_date<=(now() at time zone 'Europe/Berlin')::date and coalesce(original.allowance_expense,t.allowance_expense) and coalesce(t.budget_month,original.budget_month,date_trunc('month',e.operation_date)::date)=?",BigDecimal.class,java.time.YearMonth.parse(month).atDay(1));
  var amount=r.budget()==null?null:r.budget().plan().plannedExpense();
  var percent=amount==null||amount.signum()==0?null:spent.multiply(new BigDecimal("100")).divide(amount,2,java.math.RoundingMode.HALF_UP);
  return new View(month,r.budget()!=null,amount,spent,amount==null?null:amount.subtract(spent),percent,amount!=null&&spent.compareTo(amount)>0,r.budget()==null?0:r.budget().version());
 }
 public View save(String month,Save d){
  var r=budgets.report(month,FinanceScope.PERSONAL,null);long version=r.budget()==null?0:r.budget().version();Money.version(version,d.version());
  if(r.budget()==null)budgets.create(new BudgetDto.Create(month,FinanceScope.PERSONAL,new BudgetDto.Plan(BigDecimal.ZERO,d.amount(),List.of())));
  else {var p=r.budget().plan();budgets.update(r.budget().id(),new BudgetDto.Update(d.version(),new BudgetDto.Plan(p.plannedIncome(),d.amount(),p.limits())));}
  return get(month);
 }
}
