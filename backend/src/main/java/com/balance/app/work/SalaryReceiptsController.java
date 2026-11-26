package com.balance.app.work;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/work-calendar/{month}/salary-receipts")
public class SalaryReceiptsController {
 private final SalaryReceiptsService service;
 public SalaryReceiptsController(SalaryReceiptsService service){this.service=service;}
 @GetMapping public SalaryReceiptsService.View get(@PathVariable String month){return service.get(month);}
 @PostMapping public SalaryReceiptsService.View record(@PathVariable String month,@Valid @RequestBody SalaryReceiptsService.Input input,@RequestHeader("Idempotency-Key") UUID key){return service.record(month,input,key);}
}
