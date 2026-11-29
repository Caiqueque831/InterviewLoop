// Identifies the exact shipped drafts when upgrading the original marketing case in place.
// Keys combine UTF-16 length and FNV-1a (resumeRevision). Rows use the four original résumé passages in source order.
export const marketingV4Stories = ["8m-axxpa6","7e-iidqhu","7r-vnbwq3","79-whkl7x"]

export const marketingV4Behavioral: Record<"zh" | "en", Record<string, string[]>> = {
  zh: {
    goal: ["6c-aot94p","8s-1c6f375","96-1qkmf63","5o-1ac478x"],
    leadership: ["61-ddghqv","8r-rq4arg","97-w2t87s","6j-1w2wu3e"],
    analysis: ["6b-1stc48j","61-1xx4thw","98-11bwxpa","8u-189jvp5"],
    influence: ["ad-1b3pzit","6p-qrzj1m","5x-1mh7svo","8v-1syqawa"],
    teamwork: ["ai-oa8lj7","5k-zbimqi","9g-r2ewad","5w-14wqja"],
    innovation: ["6k-19ve8xm","90-nrugtn","9a-1pasmb8","5j-2voghn"],
    priorities: ["69-hqadcf","93-y3uif3","5r-iroaei","8w-18gopk2"],
    learning: ["a1-1bjpe9u","68-1qf3t5e","6r-1tb1rsh","8t-13w6j1x"],
  },
  en: {
    goal: ["i1-11ckk5d","q5-7bpm3m","od-wmbtw5","hh-1il3n08"],
    leadership: ["gr-m3jp48","pu-nykovo","pv-16477xm","jo-1x3zycb"],
    analysis: ["hf-1bcxq5w","kh-1bsifol","p9-xun5ou","o5-kzvm6o"],
    influence: ["rb-1ppf5ug","lw-1az5ctf","j7-1ljw9j9","mz-10ldrux"],
    teamwork: ["qu-1rkknc5","i0-tjqixt","py-1bvlom3","il-lj58n"],
    innovation: ["ii-47izfv","qr-7ygylb","po-llcy5x","hs-1nh2zrp"],
    priorities: ["je-qd0lkf","qt-1enan4y","hs-r6roqp","nh-1ldxfbm"],
    learning: ["q8-16ifgaq","j0-cldjo9","jf-1o7xjug","n0-18zt697"],
  },
}

export const marketingV4Cases: Record<"zh" | "en", Record<string, string[][]>> = {
  zh: {
    star: [["9m-5n7rq4","6c-138s051"],["8i-19kvbfz","6m-1yeptqg"],["8q-6e9bh0","5y-1g57qi9"],["8h-1ftcetw","5y-1v14z3g"]],
    goal: [["7y-15mzt5f","at-okppk8"],["ac-18c0wqh","cn-1yk5qu8"],["ao-1edmpdl","cq-djvnsk"],["79-42elbv","9n-y035rm"]],
    leadership: [["7p-1auagu9","ai-zjocvq"],["ad-71qtpg","cm-1bzv2x1"],["ar-149y8mm","cr-e3xvpb"],["86-7lycog","ai-1evbx11"]],
    analysis: [["7y-15w3a8f","as-zalqxy"],["7k-rwtkai","9u-3s95q5"],["ar-1fall48","cs-2hmlyl"],["ai-b0i4iv","cv-12vkklu"]],
    influence: [["by-1o50ib3","ew-1yoctg8"],["84-nzafhe","ai-1n4h22n"],["7a-18b553y","9f-m5cwz3"],["af-15e4lc","cw-now08t"]],
    teamwork: [["c9-1k0yej9","f1-vg9fuy"],["75-19mg0da","9d-50q01b"],["b1-1b0lqan","d0-17fo40q"],["7k-lpbxik","9v-1trn0sx"]],
    innovation: [["82-14gkt37","b1-fpoclb"],["ag-1lk8avo","cv-1nffzxq"],["ao-amvxm9","cu-1t6czaz"],["70-19vmcv2","9i-1sj7dm0"]],
    priorities: [["7t-12dli0h","aq-exqoki"],["al-lnt25v","cy-1fdillm"],["75-1suyp30","99-1iyvjop"],["ah-3y8f8m","cx-1faf9tx"]],
    learning: [["bn-1q3tha0","ek-19rsftn"],["7o-yzpj3g","a1-qwocrb"],["85-xx8fa3","a9-10nvk3y"],["ae-1bygy6v","cu-1gyf1m2"]],
  },
  en: {
    star: [["o6-v7fchb","jb-10ks65"],["ol-cn3ig3","jx-1awup7n"],["np-1h99uig","g6-2hmcey"],["la-4fm9ad","fx-1n6yww2"]],
    goal: [["ma-1ysm25k","sq-6ey03d"],["ue-14tisxw","10p-zkvzgp"],["sj-orpyl1","xt-h1c5f3"],["lh-1svoqhd","qn-od65hv"]],
    leadership: [["kz-zqo9l2","rg-8huff4"],["u2-15qpz43","10e-vzgm77"],["u0-1hbaten","zb-1jusaes"],["nn-19ctxr7","su-myigxk"]],
    analysis: [["m3-dplce","s4-vmx60o"],["p3-8b889m","uz-1s02vje"],["tu-rnq7hr","yp-ksl21c"],["sm-kvlc86","xd-x6c9m3"]],
    influence: [["v6-1tez2nt","122-1w7ppxw"],["pn-18klspb","we-hbk3xk"],["mv-s4n5zp","sl-8ea0dz"],["ql-5hdsj4","w7-zbksb6"]],
    teamwork: [["vm-auvk0e","11l-1bgg2gv"],["mo-m1b8e5","si-1iawcfe"],["ul-1n4s42h","ze-wkkd47"],["n2-q1654g","rr-109dcxc"]],
    innovation: [["mv-1yzmz1l","t7-110h4j9"],["v4-1to43tg","11b-o0edqs"],["ty-1fx1gjs","z4-15vxncp"],["lw-1du10fz","qy-1xha8j2"]],
    priorities: [["no-qp30c4","u3-h4xzo5"],["v3-ptxh1o","11d-tabxad"],["lx-6db34z","r6-1y2j50l"],["rk-t0vkv1","wp-8ta3x"]],
    learning: [["u5-9l1pc0","10z-1lft52s"],["mt-1xbnpd6","ti-4flewy"],["n5-6fprx1","st-4yzp3u"],["qo-bxh169","w8-12f615k"]],
  },
}

export const marketingV4MockQuestions = [
  ["请用两分钟介绍一下自己。","Could you introduce yourself in about two minutes?"],
  ["做酷狗唱唱的会员增长时，你对不同用户分别做了什么？","What did you change for different groups of potential Kugou Changchang subscribers?"],
  ["预算只够做一项，你会扩大会员广告曝光，还是改付费入口的权益文案？","If budget covers just one change, would you expand membership ad reach or revise copy at the payment prompt?"],
  ["蔚来门店的内容工作怎样和到店接待、试驾邀约衔接？","How did your work on the store’s social account connect with your work as an advisor?"],
  ["为什么想申请市场营销与运营培训生？","Why are you applying for a marketing and operations trainee role?"],
  ["你怎么理解消费品牌的市场营销与运营培训生岗位？","How do you understand the marketing and operations trainee role at a consumer brand?"],
  ["在奥美，哪些问题要问消费者，哪些问题可以通过竞品内容回答？","Which questions did you answer with consumer research, and which could a competitor report answer?"],
  ["TCL 的人才培养项目中，你交付了哪些其他部门可以直接使用的东西？","What did the HR centre and business teams receive from your work on the training programme?"],
  ["你对市场营销与运营的职业规划是什么？","How do you see your career in marketing and operations developing?"],
  ["假设会员推广的点击率上升，开通量却没有变化，你先查哪里？","Suppose a membership campaign gets a higher click-through rate but no more membership openings. What do you check?"],
] as const

export const marketingV4Tasks = {
  zh: ["13-t6nu54","v-1u9h1xc","v-nzqtn","v-e7i9fp"],
  en: ["2c-oyjmjn","2c-oyjmjn","2c-oyjmjn","2c-oyjmjn"],
}

export const marketingV4Portrait = ["19-1sfu52y","1p-14zu576","y-7lmb0g","q-4tgtid"]
