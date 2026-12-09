package com.balance.app.account;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/money/household-direct")
public class HouseholdDirectPaymentController {
 private final HouseholdDirectPaymentService service;
 public HouseholdDirectPaymentController(HouseholdDirectPaymentService service){this.service=service;}
 @GetMapping public List<HouseholdDirectPaymentService.View> list(@RequestParam String month){return service.list(month);}
 @PostMapping public HouseholdDirectPaymentService.View pay(@RequestParam String month,@Valid @RequestBody HouseholdDirectPaymentService.Input input,@RequestHeader("Idempotency-Key") UUID key){return service.pay(month,input,key);}
}
