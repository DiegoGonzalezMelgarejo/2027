package com.parroquia.catequesis.servicio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

public final class Montos {

    private Montos() {
    }

    /**
     * Reparte un total en n partes iguales con dos decimales.
     * La ultima parte absorbe la diferencia de redondeo, asi la suma siempre da el total.
     */
    public static List<BigDecimal> repartir(BigDecimal total, int partes) {
        if (partes < 1) {
            throw new IllegalArgumentException("partes debe ser >= 1");
        }
        BigDecimal parte = total.divide(BigDecimal.valueOf(partes), 2, RoundingMode.DOWN);
        List<BigDecimal> resultado = new ArrayList<>(partes);
        for (int i = 0; i < partes - 1; i++) {
            resultado.add(parte);
        }
        resultado.add(total.subtract(parte.multiply(BigDecimal.valueOf(partes - 1))).setScale(2, RoundingMode.HALF_UP));
        return resultado;
    }
}
