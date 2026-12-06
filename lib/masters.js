export const MASTER_ORDER = [
  "Tyre",
  "Tube",
  "Patch",
  "Solution",
  "Plug",
  "Neck",
  "Beats",
  "Tubeless Kit",
  "Machine",
  "Tools",
  "Filing Stone",
  "Parts",
];

export function masterIndex(m) {
  const i = MASTER_ORDER.indexOf(m);
  return i === -1 ? 999 : i;
}
