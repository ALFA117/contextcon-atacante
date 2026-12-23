/** Monto en pesos, sin centavos: $84,500. El mismo para la interfaz en los dos idiomas y para los scripts (con enteros, es-MX y en-US dan lo mismo). */
export const money = (n: number) => `$${n.toLocaleString("en-US")}`;
