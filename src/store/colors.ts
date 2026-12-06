/** Text color that reads well on a brand color. */
export function inkOn(color: string | null | undefined) {
  switch ((color ?? "").toLowerCase()) {
    case "#55424a":
    case "#5b4659":
    case "#3a2420":
      return "#f5ead8";
    case "#a0673f":
    case "#8a9a62":
    case "#d9607a":
      return "#ffffff";
    default:
      return "#55424a";
  }
}

export const PLUM = "#55424a";
