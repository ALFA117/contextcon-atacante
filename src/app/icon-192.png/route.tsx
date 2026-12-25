import { appIcon } from "@/lib/app-icon";

// Ícono de 192 px para el manifest (instalar el sitio en el celular).
export function GET() {
  return appIcon(192);
}
