package com.balance.app.account;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

/** Earnings and cash dates are independent. This service never posts an income. */
@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class SalaryScheduleService {
  public static final UUID SALARY_CATEGORY=UUID.fromString("00000000-0000-0000-0002-000000000001");
  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final com.balance.app.work.WorkCalendarService work;
  public SalaryScheduleService(JdbcTemplate jdbc,com.balance.app.work.WorkCalendarService work,@org.springframework.beans.factory.annotation.Value("${balance.time-zone:Europe/Berlin}") String zone){this.jdbc=jdbc;this.work=work;clock=Clock.system(ZoneId.of(zone));}
  public BigDecimal plannedAmount(YearMonth month){
    var rows=jdbc.queryForList("select mine,mine_source from household_monthly_income where month=?",month.atDay(1));
    if(rows.isEmpty())return work.get(month.toString()).payroll().net();
    var row=rows.getFirst();var saved=(BigDecimal)row.get("mine");
    if(!"SHIFTS".equals(row.get("mine_source")))return saved;
    var net=work.get(month.toString()).payroll().net();return net==null?saved:net;
  }
  public record Receipt(String workMonth,LocalDate date,BigDecimal amount){}
  public static LocalDate defaultDate(YearMonth work){
    return work.getYear()==9999&&work.getMonthValue()==12?work.atEndOfMonth():work.plusMonths(1).atDay(15);
  }
  private List<Receipt> plannedReceipts(YearMonth cashMonth){
    var candidates=jdbc.query("select month,mine,mine_receipt_date from household_monthly_income where month<=? and mine>0 and (mine_receipt_date between ? and ? or mine_receipt_date is null and month=?) order by month",
        (rs,n)->{var work=YearMonth.from(rs.getObject("month",LocalDate.class));var date=rs.getObject("mine_receipt_date",LocalDate.class);return new Receipt(work.toString(),date==null?defaultDate(work):date,rs.getBigDecimal("mine"));},cashMonth.atEndOfMonth(),cashMonth.atDay(1),cashMonth.atEndOfMonth(),cashMonth.minusMonths(1).atDay(1));
    return candidates.stream().filter(r->YearMonth.from(r.date()).equals(cashMonth)).map(r->new Receipt(r.workMonth(),r.date(),plannedAmount(YearMonth.parse(r.workMonth())))).sorted(Comparator.comparing(Receipt::date).thenComparing(Receipt::workMonth)).toList();
  }
  /** A dated salary entry covers the work-month plan; it cannot add a second full salary. */
  public BigDecimal remainingPendingSalary(YearMonth cashMonth,BigDecimal pending){
    if(pending.signum()==0||plannedReceipts(cashMonth).isEmpty())return pending;
    var remaining=receipts(cashMonth).stream().map(r->uncovered(r,cashMonth)).reduce(BigDecimal.ZERO,BigDecimal::add).subtract(unassignedReceived(cashMonth,"EUR")).max(BigDecimal.ZERO);
    return pending.min(remaining);
  }
  public List<Receipt> receipts(YearMonth cashMonth){
    return plannedReceipts(cashMonth).stream().map(r->{
      var paid=jdbc.queryForMap("select coalesce(sum(t.amount) filter(where t.operation_date<?),0) prior,coalesce(bool_or(s.part='FINAL'),false) finished from salary_receipts s join financial_transactions t on t.id=s.transaction_id where s.work_month=? and not t.deleted and t.type='INCOME' and t.category_id=? and t.currency='EUR' and t.status='CONFIRMED' and t.operation_date<=?",cashMonth.atDay(1),YearMonth.parse(r.workMonth()).atDay(1),SALARY_CATEGORY,LocalDate.now(clock));
      return new Receipt(r.workMonth(),r.date(),Boolean.TRUE.equals(paid.get("finished"))?BigDecimal.ZERO:r.amount().subtract((BigDecimal)paid.get("prior")).max(BigDecimal.ZERO));
    }).sorted(Comparator.comparing(Receipt::date).thenComparing(Receipt::workMonth)).toList();
  }
  public BigDecimal alreadyReceived(YearMonth cashMonth,String currency){
    return jdbc.queryForObject("select coalesce(sum(amount),0) from financial_transactions where type='INCOME' and category_id=? and status='CONFIRMED' and not deleted and currency=? and operation_date between ? and ? and operation_date<=?",BigDecimal.class,SALARY_CATEGORY,currency,cashMonth.atDay(1),cashMonth.atEndOfMonth(),LocalDate.now(clock));
  }
  public BigDecimal unassignedReceived(YearMonth cashMonth,String currency){
    return jdbc.queryForObject("select coalesce(sum(t.amount),0) from financial_transactions t where t.type='INCOME' and t.category_id=? and t.status='CONFIRMED' and not t.deleted and t.currency=? and t.operation_date between ? and ? and t.operation_date<=? and not exists(select 1 from salary_receipts s where s.transaction_id=t.id)",BigDecimal.class,SALARY_CATEGORY,currency,cashMonth.atDay(1),cashMonth.atEndOfMonth(),LocalDate.now(clock));
  }
  public BigDecimal uncovered(Receipt r,YearMonth cashMonth){
    var paid=jdbc.queryForObject("select coalesce(sum(t.amount),0) from salary_receipts s join financial_transactions t on t.id=s.transaction_id where s.work_month=? and not t.deleted and t.type='INCOME' and t.category_id=? and t.currency='EUR' and t.status='CONFIRMED' and t.operation_date between ? and ? and t.operation_date<=?",BigDecimal.class,YearMonth.parse(r.workMonth()).atDay(1),SALARY_CATEGORY,cashMonth.atDay(1),cashMonth.atEndOfMonth(),LocalDate.now(clock));
    return r.amount().subtract(paid).max(BigDecimal.ZERO);
  }
  public BigDecimal expected(YearMonth cashMonth,String currency){
    if(!currency.equals("EUR"))return BigDecimal.ZERO;
    return receipts(cashMonth).stream().map(r->uncovered(r,cashMonth)).reduce(BigDecimal.ZERO,BigDecimal::add).subtract(unassignedReceived(cashMonth,currency)).max(BigDecimal.ZERO);
  }
}
