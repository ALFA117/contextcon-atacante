# Recordar al atacante · ContextCon

Sistema multiagente que detecta robos de cuenta compartiendo señales en **Meko** (reto *Remember the Attacker* de ContextCon).

## Estado
- [x] Cliente de Meko por MCP (`src/lib/meko.ts`)
- [x] Generador de ~2,000 eventos sintéticos con 5 ataques sembrados y respuestas correctas (`src/lib/data/`)
- [ ] Agentes vigilantes e investigador
- [ ] Comparación con Meko vs. sin Meko
- [ ] Panel en vivo

## Correrlo
```bash
pnpm install
cp .env.example .env.local   # y pon tus llaves
pnpm test                    # pruebas
pnpm data:gen                # genera data/events-seed{42,7,1337}.json
pnpm meko:smoke              # prueba la conexión con Meko (gasta 1 memory search)
```

## Ataques sembrados
| Ataque | Qué hace | Por qué cuesta detectarlo |
|---|---|---|
| Relleno de credenciales | 1 IP prueba 15 cuentas en 4 min y entra a una | Fácil si se cuenta por IP |
| Viaje imposible | México y Moscú en 5 minutos | Hay un viajero legítimo a Madrid como trampa |
| Granja de dispositivos | 1 aparato entra a 8 cuentas desde IPs distintas | Cada inicio de sesión se ve normal |
| Robo de cuenta (phishing) | Entra a la primera, cambia MFA, correo y contraseña, retira | Cada evento por separado es legítimo |
| Ataque lento | 1 intento cada ~40 min en 20 cuentas; entra con el aparato de la granja | Solo se conecta recordando señales de horas antes |
