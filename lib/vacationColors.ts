// Paleta fija de colores por integrante — determinista (misma persona, mismo
// color siempre) en vez de asignar al azar en cada carga.
const PALETTE = [
  "#2C40FF", // azul (primary)
  "#14B8A6", // teal
  "#8B5CF6", // violeta
  "#EC4899", // rosa
  "#F59E0B", // ámbar
  "#22C55E", // verde
  "#06B6D4", // cian
  "#F97316", // naranjo
];

export function colorForMember(memberId: string | null, memberName: string): string {
  const key = memberId ?? memberName;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}
