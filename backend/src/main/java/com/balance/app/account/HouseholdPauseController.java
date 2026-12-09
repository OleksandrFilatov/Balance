package com.balance.app.account;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/money/household-pause")
public class HouseholdPauseController {
 private final HouseholdPauseService service;
 public HouseholdPauseController(HouseholdPauseService service){this.service=service;}
 @GetMapping public HouseholdPauseService.View get(@RequestParam String month){return service.get(month);}
 @PutMapping public HouseholdPauseService.View change(@Valid @RequestBody HouseholdPauseService.Change change){return service.change(change);}
}
