package com.parroquia.catequesis.servicio;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MontosTest {

    @Test
    void repartirEnPartesIgualesLaUltimaAbsorbeElRedondeo() {
        List<BigDecimal> partes = Montos.repartir(new BigDecimal("100"), 3);
        assertEquals(List.of(new BigDecimal("33.33"), new BigDecimal("33.33"), new BigDecimal("33.34")), partes);
    }

    @Test
    void unaCuotaEsPagoUnico() {
        assertEquals(List.of(new BigDecimal("80.00")), Montos.repartir(new BigDecimal("80"), 1));
    }

    @Test
    void laSumaSiempreDaElTotal() {
        BigDecimal total = new BigDecimal("125.50");
        for (int n = 1; n <= 12; n++) {
            BigDecimal suma = Montos.repartir(total, n).stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            assertEquals(0, suma.compareTo(total), "n = " + n);
        }
    }

    @Test
    void descuentaDesdeLaUltimaCuota() {
        List<BigDecimal> cuotas = List.of(new BigDecimal("30"), new BigDecimal("30"), new BigDecimal("30"));
        assertEquals(List.of(new BigDecimal("30"), new BigDecimal("15"), new BigDecimal("0")),
                Montos.descontar(cuotas, new BigDecimal("45")));
    }
}
