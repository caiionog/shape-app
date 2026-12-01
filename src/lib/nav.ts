// Ação pendente entre abas (ex.: "Começar treino" na aba Hoje abre o registro na aba Treino)
let pendingSplitDay: number | undefined
export function setPendingSplitDay(i: number) { pendingSplitDay = i }
export function takePendingSplitDay() { const v = pendingSplitDay; pendingSplitDay = undefined; return v }
