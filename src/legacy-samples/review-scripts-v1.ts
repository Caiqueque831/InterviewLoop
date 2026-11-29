// Identifies previously shipped sample scripts. Each key is the revision of a question and its original answer.
// Draft revisions are listed in full, compact, then (where present) clarified and limited order.
export const previousRewriteKinds = ['full','compact','clarified','limited'] as const
export const previousSampleRewrites: Record<string, { zh: string[]; en: string[] }> = {
  '5x-1o6k978': { zh: ['47-p63x0e', '24-6b76h4'], en: ['a4-1q52bt4', '5e-1s4okfq'] },
  '4q-1rayxyd': { zh: ['45-8p7rou', '21-1e5jz8z', '2x-1b2fjrw', '2d-1px6zwh'], en: ['b6-ts0olt', '6g-q4tdbd', '89-1h17o62', '7q-e7aok'] },
  '2o-1t9yv6a': { zh: ['2n-1t7q7ry', '1d-13i5anp'], en: ['7e-10u6333', '3w-kmodgl'] },
  '4j-1uh5rjb': { zh: ['3d-1lddfic', '1v-1jfz5rd'], en: ['am-1dib51v', '4p-14517pb'] },
  '4v-uuibj0': { zh: ['2l-18whxl6', '1j-1udbvht'], en: ['7b-9kb6lo', '4n-1le69t6'] },
  '55-1857ob7': { zh: ['3t-kwqnz3', '22-1hba5um'], en: ['ap-1vajvt9', '6k-1j1sotn'] },
  '3y-b3lmr1': { zh: ['2s-1dzyf7e', '1g-sc31rn'], en: ['7x-v2jvke', '4t-1sqo6yn'] },
  '51-1s4zk0l': { zh: ['3m-1p1dyel', '1k-yxhors'], en: ['9v-15a8fi0', '4x-1fs0y7o'] },
  '3w-bopsxj': { zh: ['3b-1tpc541', '1z-106540v'], en: ['84-15kmlx9', '5l-7qspui'] },
  '38-sf0j59': { zh: ['31-9wm7a1', '1y-murg89'], en: ['8j-15o2zwa', '5a-rqwoiq'] },
  '3v-uqlwcr': { zh: ['3a-l2s25', '1t-4wb02s'], en: ['8g-u7abc3', '61-daxgt'] },
  '56-lsgmx1': { zh: ['3v-10cclsk', '22-tg56gj'], en: ['a3-142n7uf', '55-12fitss'] },
  '5a-n4j4gz': { zh: ['3b-1yfwx0c', '1l-snzhh0'], en: ['9o-1k2yhtr', '5f-100g0g6'] },
  '50-1m2elyo': { zh: ['34-emp9ph', '1g-14a18xs'], en: ['8b-177wpi0', '4i-1l5gktl'] },
  '59-16g67ta': { zh: ['2p-1v5m0we', '1h-1rknpcb'], en: ['9j-5w3k8z', '4z-19xeyyv'] },
  '4y-1cgdvlo': { zh: ['3h-1of6npr', '1w-13ag685'], en: ['a1-2cecej', '56-1n2z1w8'] },
  '2y-4t72v': { zh: ['3a-31fqrg', '1d-mzqxzf'], en: ['9q-1wsug5p', '4v-1xv28th'] },
  '3h-mpevkv': { zh: ['33-crpxjj', '1l-p0f272'], en: ['a4-1rqbw27', '56-1aaqfuk'] },
  '5h-ofcbm': { zh: ['4t-npprme', '27-2r4qkh'], en: ['ee-f4h4mq', '6j-884heq'] },
  '5g-1mc38pa': { zh: ['44-p94brz', '1w-1hobvxm'], en: ['be-nyn0wu', '4c-dhehht'] },
  '4p-s6fyeb': { zh: ['32-8hhuto', '1o-l3iqzx'], en: ['94-1gwtp7g', '5c-8dgjxf'] },
  '5k-gbr4i9': { zh: ['3p-h19ihe', '1i-13jl617'], en: ['ba-1lxjqom', '4j-1ibqajn'] },
  '6h-1vy713p': { zh: ['4n-1t0nitd', '1j-yt2ley'], en: ['9n-1jgcbp3', '55-1st62fi'] },
  '54-1wd8ejb': { zh: ['47-ovyhqx', '1r-vr4oaj'], en: ['ca-1rm87zs', '4j-qn9k4p'] },
  '5b-1rkim7v': { zh: ['4i-h6i93y', '1o-1sado7'], en: ['d0-1un3fyv', '4h-qwge0t'] },
  '4k-eqtqoq': { zh: ['32-1ie4r9f', '1j-2pp1v7'], en: ['8r-1gxunh1', '3z-1evjrkn'] },
  '5g-19mzadl': { zh: ['3d-b149ma', '1r-1ea7s7d'], en: ['9w-dn3vwp', '5a-1ezyk4j'] },
  '4w-lfjge4': { zh: ['32-1urhxci', '1h-dhly0e'], en: ['90-1pjqmkm', '4x-1ht1dsm'] },
  '5o-150en76': { zh: ['45-qcx4z1', '1r-1tym2v4'], en: ['d3-rq09u4', '5h-p69bfw'] },
}

// Exact factory revisions that immediately preceded the question-first motivation and measurement examples.
export const laterSampleRewrites: typeof previousSampleRewrites = {
  '5x-1o6k978': { zh: ['6t-7g27fc'], en: ['im-92n6gk'] },
  '4q-1rayxyd': { zh: ['6b-ifpol2','31-1ys4gjb','46-rvb4v3','3u-1j0w78i'], en: ['il-1dmzql4','8y-zjp47c','br-ig4oyx','a0-jq0lcv'] },
  '5h-ofcbm': { zh: ['7i-1nkdjgf','4f-1mj6ynn'], en: ['na-1lyvelb','cy-15z8634'] },
  '4p-s6fyeb': { zh: ['80-zb6qy2','4w-i3ia67'], en: ['ll-ec3vu8','ct-jx6onn'] },
}

// The two factory why-role rewrites that immediately preceded the preference-led examples.
export const priorWhyRoleRewrites: typeof previousSampleRewrites = {
  '5x-1o6k978': { zh: ['6h-rigf4p','3c-rey0z8'], en: ['ki-6wlshj','94-kjrods'] },
  '5h-ofcbm': { zh: ['7i-1nkdjgf','4y-plan2u'], en: ['na-1lyvelb','ge-fpin1e'] },
}
