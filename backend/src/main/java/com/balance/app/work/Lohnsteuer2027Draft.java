package com.balance.app.work;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Monthly class-I forecast from BMF PAP draft 8 October 2026, pages 14 and 39.
 * Shares the unchanged standard-employment control flow with PAP 2026.
 * No age relief, bonuses, church tax or child allowances. See docs/payroll-2027-update.md.
 */
final class Lohnsteuer2027Draft extends Lohnsteuer2026 {
  private static BigDecimal n(String value) { return new BigDecimal(value); }

  @Override void calculate() {
    if (STKL != 1 || LZZ != 2 || R != 0 || ZKF.signum() != 0)
      throw new IllegalArgumentException("2027 draft supports monthly tax class I without church tax or child allowances");
    super.calculate();
  }

  @Override void MPARA() {
    super.MPARA();
    BBGRVALV = n("106200");
    BBGKVPV = n("76500");
    GFB = n("12564");
    // The draft assumes a childless surcharge of 0.9%, compared with 0.6% in 2026.
    if (PVZ == 1) PVSATZAN = PVSATZAN.add(n("0.003"));
  }

  @Override void UPTAB26() {
    if (X.compareTo(GFB.add(BigDecimal.ONE)) < 0) ST = BigDecimal.ZERO;
    else if (X.compareTo(n("17800")) < 0) {
      Y = X.subtract(GFB).divide(n("10000"),6,RoundingMode.DOWN);
      ST = Y.multiply(n("952.24")).add(n("1400")).multiply(Y).setScale(0,RoundingMode.DOWN);
    } else if (X.compareTo(n("70601")) < 0) {
      Y = X.subtract(n("17799")).divide(n("10000"),6,RoundingMode.DOWN);
      ST = Y.multiply(n("170.74")).add(n("2397")).multiply(Y).add(n("993.86")).setScale(0,RoundingMode.DOWN);
    } else if (X.compareTo(n("250000")) < 0) {
      ST = X.multiply(n("0.42")).subtract(n("11241.73")).setScale(0,RoundingMode.DOWN);
    } else ST = X.multiply(n("0.45")).subtract(n("18741.70")).setScale(0,RoundingMode.DOWN);
    ST = ST.multiply(BigDecimal.valueOf(KZTAB));
  }
}
