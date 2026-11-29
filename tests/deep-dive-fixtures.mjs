// Synthetic warehouse exercise for provider-contract tests. Production code never imports this.
export const inventoryActions = [
  '第一步，我会先核对不同来源是否覆盖同一批业务，再检查各自的登记时间。如果有人说某张单缺了一条，我会先弄清他指的是发出时填写的记录，还是接收时对过实物的记录。先把这件事说明白，后面才知道该找哪一份底单。',
  '第二步，我沿着交接顺序比较记录。我关心的是这个差异第一次出现在哪里。如果上一个环节还是同一笔物品，下一个环节才有不同，就应该先回查这次交接，而不是请所有人重新盘一遍。遇到登记方式不同，我会先确认两边填的实际含义。',
  '第三步，我把可以相互印证的记录和还需要核查的条目分开。对于仍然不一致的记录，我会回到原始交接单核验，把计量单位不同和确实漏记的情况分开，避免调整正常的记录。这样交给同事的是有线索的核查范围，对方知道下一步该查哪一个节点。',
].join('\n\n')

export function inventoryAnswer(opening, language = 'en') {
  if (language === 'zh') return [
    opening, inventoryActions,
    '我从中学到，核对完能交给下一环使用的结果，是每条差异对应的对象和下一步判断。下次遇到两份表说法不同时，我会先把它们对到同一笔交接，再决定哪里值得投入时间复核。',
  ].join('\n\n')
  return [opening,
    'First, I would establish which receipt and entry describe the same handover. A dispatch entry can be correct at the time it is made and still differ from the eventual receiving entry. I would compare them only after I could explain what each entry represents and who signs for it.',
    'Second, I would trace a disputed entry back through the handover in order. If the same item is identifiable on both records, I can ask about the first place where the descriptions diverge. If the items cannot be matched, changing either count would conceal the reason for the difference.',
    'Third, I would distinguish a record that still needs an original receipt from a record whose apparent discrepancy can already be explained. On handover I would give the next person the particular entry and the open question about it, so that they know where to start looking.',
    'The useful output here is a check someone else can repeat. When I encounter another disagreement between records I start by aligning the object and time of the handover, then decide whether the evidence warrants a recount.',
  ].join('\n\n')
}
