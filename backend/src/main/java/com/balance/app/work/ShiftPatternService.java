package com.balance.app.work;

import com.balance.app.service.*;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ShiftPatternService {
 private final JdbcTemplate jdbc;
 private final ApplicationEventPublisher events;
 public ShiftPatternService(JdbcTemplate jdbc,ApplicationEventPublisher events){this.jdbc=jdbc;this.events=events;}
 public record Pattern(String firstName,LocalTime firstStart,LocalTime firstEnd,String secondName,LocalTime secondStart,LocalTime secondEnd,long version,LocalDate effectiveFrom){}
 public record Change(@NotBlank @Size(max=60) String firstName,@NotNull LocalTime firstStart,@NotNull LocalTime firstEnd,@NotBlank @Size(max=60) String secondName,@NotNull LocalTime secondStart,@NotNull LocalTime secondEnd,@PositiveOrZero long version){}
 private final org.springframework.jdbc.core.RowMapper<Pattern> mapper=(rs,n)->new Pattern(rs.getString("first_name"),rs.getObject("first_start",LocalTime.class),rs.getObject("first_end",LocalTime.class),rs.getString("second_name"),rs.getObject("second_start",LocalTime.class),rs.getObject("second_end",LocalTime.class),rs.getLong("version"),rs.getObject("effective_from",LocalDate.class));
 @Transactional(readOnly=true)
 public Pattern get(){return jdbc.query("select * from work_shift_patterns order by effective_from desc limit 1",mapper).stream().findFirst().orElse(new Pattern(null,LocalTime.of(6,0),LocalTime.of(14,30),null,LocalTime.of(14,30),LocalTime.of(23,0),0,null));}
 @Transactional(readOnly=true)
 public NavigableMap<LocalDate,Pattern> through(LocalDate last){var result=new TreeMap<LocalDate,Pattern>();for(var p:jdbc.query("select * from work_shift_patterns where effective_from<=? order by effective_from",mapper,last))result.put(p.effectiveFrom(),p);return result;}
 public Pattern save(Change change){
  jdbc.execute("select pg_advisory_xact_lock(729145099)");var prior=get();Money.version(prior.version(),change.version());
  if(change.firstName()==null||change.firstName().isBlank()||change.firstName().length()>60||change.secondName()==null||change.secondName().isBlank()||change.secondName().length()>60)throw DomainException.invalid("Укажите название смены до 60 символов.");
  WorkCalendarService.minutes(change.firstStart(),change.firstEnd(),true);WorkCalendarService.minutes(change.secondStart(),change.secondEnd(),true);
  var from=LocalDate.now(ZoneId.of("Europe/Berlin")).plusDays(1);
  jdbc.update("insert into work_shift_patterns(effective_from,first_name,first_start,first_end,second_name,second_start,second_end,version) values(?,?,?,?,?,?,?,?) on conflict(effective_from) do update set first_name=excluded.first_name,first_start=excluded.first_start,first_end=excluded.first_end,second_name=excluded.second_name,second_start=excluded.second_start,second_end=excluded.second_end,version=excluded.version",from,change.firstName().strip(),change.firstStart(),change.firstEnd(),change.secondName().strip(),change.secondStart(),change.secondEnd(),prior.version()+1);
  events.publishEvent(new WorkCalendarChanged(YearMonth.from(from).toString()));return get();
 }
}
