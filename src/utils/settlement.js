export function calculateSettlement(people, expenses) {
  const balances = Object.fromEntries(people.map(p => [p.id, 0]))
  for (const e of expenses) {
    const cents = Math.round(Number(e.amount) * 100)
    if (!cents || !balances.hasOwnProperty(e.paidBy)) continue
    balances[e.paidBy] += cents
    const ids = e.splitWith || []
    if (e.splitMode === 'custom' && e.shares) {
      for (const [id, value] of Object.entries(e.shares)) if (balances.hasOwnProperty(id)) balances[id] -= Math.round(Number(value) * 100)
    } else if (ids.length) {
      const each = Math.floor(cents / ids.length)
      let remainder = cents - each * ids.length
      ids.forEach(id => { if (balances.hasOwnProperty(id)) { balances[id] -= each + (remainder-- > 0 ? 1 : 0) } })
    }
  }
  const debtors = people.map(p => ({ id: p.id, amount: -balances[p.id] })).filter(x => x.amount > 0).sort((a,b) => b.amount-a.amount)
  const creditors = people.map(p => ({ id: p.id, amount: balances[p.id] })).filter(x => x.amount > 0).sort((a,b) => b.amount-a.amount)
  const transfers = []
  let d = 0, c = 0
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].amount, creditors[c].amount)
    if (amount) transfers.push({ from: debtors[d].id, to: creditors[c].id, amount: amount / 100 })
    debtors[d].amount -= amount; creditors[c].amount -= amount
    if (!debtors[d].amount) d++
    if (!creditors[c].amount) c++
  }
  return { balances: Object.fromEntries(Object.entries(balances).map(([id, cents]) => [id, cents / 100])), transfers }
}
