// One decision that makes each interview question distinct, even when the user selects a single project.
type Pair = readonly [string, string]
export const behavioralDecisions: Record<string, Pair[]> = {
  goal: [
    ['我把验证目标定到“愿意进一步了解”的人。先有人点击才能观察下一步，但只有点击便宜，还不能说明这个卖点值得继续投入。', 'My target was interest strong enough to justify a next step. Cheap clicks bought an observation opportunity, but did not by themselves justify investing in that angle.'],
    ['我把目标落到销售会后能联系的人。这样一来，即使抽奖发出去有很多点击，只要访客没留下可用的邮箱，活动还差关键一步。', 'I worked back from someone sales could contact after the show. Even a popular prize draw left a gap if visitors never finished registering.'],
    ['我选了一个比“开头好不好看”更具体的目标：观众能不能留到第一次实际演示。开头变热闹却没人看到设备怎么用，就得再改。', 'I defined the target around staying until the first real demonstration. An entertaining opening that lost people before the equipment did anything would still need work.'],
    ['我把传播目标拆成有人愿意看短片、愿意谈合作两个环节。前者看传播，后者要准备能回答商户实际顾虑的材料。', 'I separated reaching viewers from starting a partnership discussion. The latter required material colleagues could use to address a merchant’s questions.'],
  ],
  leadership: [
    ['我先把“卖点太多”收敛成一份设计同事能执行的任务：每组图只回答一种人的一个使用问题。这样设计遇到取舍时，也能自己判断该保留哪一镜。', 'I gave design a brief they could use independently: each set of visuals had to answer one use question for one audience. That gave us a way to resolve a disagreement about a shot.'],
    ['面对一条跨渠道的报名路径，我主动认领的是把问题定位到一个环节。先说清楚流失发生在访问前还是访问后，负责文案和页面的人才有明确的分工。', 'I took ownership of locating where the journey broke. Once we distinguished trouble before a visit from trouble on the page, the copy and page teams had different, actionable assignments.'],
    ['我能带动团队的地方在脚本交接。与其让剪辑自己猜“这里要更吸引人”，我会写清观众此时应看到什么、哪句解说能延后，给剪辑留出选素材的空间。', 'I could lead at the script handoff. I specified what viewers needed to see and which line could wait, while leaving the editor room to choose a usable shot.'],
    ['我把对外沟通分成先认识项目、再判断合作两个任务。这样拍摄同事能专心把片子讲清楚，接洽商户的同事手上也有调研依据。', 'I split the work into introducing the project and helping merchants consider participation. That gave the production and partnership work distinct deliverables.'],
  ],
  analysis: [
    ['我先排除一个容易下错的结论：同样点进广告，可能是画面新鲜，也可能真有使用需求。我会把两种解释放到后续访问和留资上验证。', 'I tested two explanations for the same click: visual novelty, or a genuine need. Visits and enquiries farther along the journey helped distinguish them.'],
    ['我先拆开来源再比较登记。如果邮件和社媒带来的人本来就不同，把两组混在一起看，渠道结构的变化很容易被误认为页面改得好。', 'I separated traffic sources before comparing registrations. Otherwise a change in the mix of email and social visitors could look like a successful page edit.'],
    ['我把观众退出的位置对回脚本。掉在解说之前和掉在操作演示之后是两种问题：前者我先查观众能不能看懂场景，后者才回头看操作有没有讲清。', 'I aligned exits with the script. Exits before the explanation sent me back to whether the situation was clear; exits after the demonstration raised a different question about the explanation.'],
    ['我把喜欢项目和能够参加分开分析。有人认同目标，却受时间和场地限制；把这类回答直接算进潜在参与者，会高估一个商户能触达的人群。', 'I separated liking the project from being able to join. Counting people with time or location barriers as available participants would overstate the opportunity for a merchant.'],
  ],
  influence: [
    ['要让团队考虑另一个卖点，我会先把建议落到可比较的两张图：同一个产品对哪类人解决什么问题，再用这些人后续的行为说明为什么值得继续测。', 'To make another message worth considering, I would put two comparable visuals side by side, explain the use problem each solves and bring in the audience’s next action.'],
    ['如果要争取页面同事优先改报名入口，光说“转化低”很难排进计划。我会把邀请文案和按钮放在一起，指出访客在哪一步突然不知道登记能得到什么。', 'To make a case for page work I would show the invitation and button together, identifying where the benefit of registering stopped being clear to a visitor.'],
    ['我和剪辑讨论调整顺序时，会把退出的位置对到一镜具体画面。这样大家讨论的是观众在那一秒已经获得了什么信息，而不是谁更喜欢哪个开头。', 'When discussing a recut I would put the exit point beside the actual shot. We could reason about what a viewer knew at that second instead of voting on a preferred opening.'],
    ['面对商户对受众的疑问，我把“大家喜欢”换成他们可以自己判断的证据：哪些人作答、为什么有兴趣、哪些条件会让人放弃参加。', 'I turned a general claim about interest into evidence a merchant could scrutinise: who answered, why they cared and which conditions might stop them taking part.'],
  ],
  teamwork: [
    ['我先和设计对齐交接内容。我把受众顾虑写成一句具体问题，设计用画面回答；遇到看法不一的地方，就交给后面的用户测试来判断。', 'I aligned the handoff with design: I supplied a concrete audience question, design answered it visually, and a user test could settle points on which we differed.'],
    ['展前内容、报名页和销售各管一段。我核对的是同一件事在交接时有没有变样：社媒承诺什么，页面请人留下什么，销售收到联系方式后又能接着谈什么。', 'I checked the joins between content, registration and sales: what we promised in the invitation, what the page asked for and what sales could follow up afterward.'],
    ['我负责把逻辑写进中英文脚本，剪辑同事更了解现有镜头能拼出什么画面。遇到顺序有争议时，我会先说清观众要看懂的动作，再一起选能表达它的镜头。', 'I owned the bilingual scripts and the editor understood the available footage. I would describe the action viewers needed to grasp, then we could choose a shot that made it visible.'],
    ['我把同一组用户回答分别交给拍片和合作沟通：前者需要能拍出来的场景，后者需要解释哪些顾客可能参与。两份交付的证据来自同一处，用法不同。', 'I translated the survey into two working handoffs: visible situations for the film and evidence of likely participation for partnership discussions.'],
  ],
  innovation: [
    ['我尝试把一条从功能讲起的产品宣传拆成按使用需求出发的素材。先固定同一个功能，再改变片中使用它的人和场景，这样才知道新讲法改善了什么。', 'I tested use-led creative in place of a feature-led introduction. Keeping the feature constant while changing its audience and setting made the new idea testable.'],
    ['我想验证一个很小的改变：把参与活动的邀请和登记按钮讲成同一个承诺。可以先改页面说明和按钮，在同类流量里看登记表现，再考虑改整套活动。', 'I wanted to test one small change: make the invitation and registration button promise the same thing. A page test with comparable traffic was cheaper than redesigning the campaign.'],
    ['我尝试调换演示顺序，把用户正在处理的庭院问题放在产品介绍之前。这样即便观众关了声音，也有机会先认出这台设备在做什么。', 'I tried reversing the usual demonstration order, opening with the garden problem before the product introduction so the purpose could be understood even on mute.'],
    ['我把问卷整理成讨论合作时能当场翻到的图表。短片负责让人理解项目，商户想问自己的顾客会不会参加时，就切到能回答这个问题的一张图。', 'I turned survey findings into charts colleagues could use during a partnership conversation. The film introduced the project; one relevant chart could answer a merchant’s specific question.'],
  ],
  priorities: [
    ['预算有限时，我会先投能区分购买意图的那组素材。点赞多却无人继续了解，就先查使用条件讲没讲明白，把扩大投放的决定往后放。', 'With limited budget I would fund the test that distinguishes purchase intent. If people liked a visual but took no next step, I would inspect the use conditions before scaling.'],
    ['我先找离有效线索最近、又能实际调整的环节。已经带来访问的渠道可以维持，先试验有流失的登记步骤，比继续增加入口流量更值得。', 'I started with the stage closest to a usable lead that we could change. Testing a leaky registration step took precedence over adding traffic to an invitation already generating visits.'],
    ['剪辑时间有限，我会先改多数观众都会经过、又集中流失的一镜。只有留住人看到了真实操作，优化后面的解说才有机会发挥作用。', 'With limited editing time I prioritised the early shot where viewers dropped. Refining later narration would help only the people who actually reached it.'],
    ['我会先给要和商户见面的同事交付能解释参与条件的图，再补更完整的问卷呈现。近期要做的合作判断决定了哪一张图先做。', 'I would deliver the participation chart before polishing the rest of the survey. The immediate decision a colleague faced in a merchant meeting determined the order.'],
  ],
  learning: [
    ['我学着把用户讲的“挺有意思”改写成可以验证的判断。先找到他说的使用场景，再看对应素材能否带来愿意进一步了解的人，练习把访谈和行为连起来。', 'I learned to turn a positive comment into a testable claim. I identified the use occasion, then checked whether matching creative attracted people willing to take a next step.'],
    ['我把渠道标记真正用到社媒和邮件两条路径上，同事拿到数据后可以从一次点击追到登记。这个练习让我开始检查不同渠道的分母能不能直接比较。', 'Applying channel tags to both email and social let me trace a click through to registration. It also taught me to check whether rates from different traffic sources had comparable denominators.'],
    ['我学会用流失位置读脚本：把一条留存曲线对回具体镜头，再把改动压缩成一句剪辑能执行的说明。下一版要看观众有没有留到实际演示。', 'I learned to read a retention curve as a script: locate the shot, turn the diagnosis into an edit instruction and check whether viewers stayed until the actual demonstration.'],
    ['我把问卷分析用在一次对外沟通里。画图前先想清商户要判断哪件事，再决定呈现哪些回答，并保留样本来自哪里，方便对方判断能否用在自己的门店。', 'I applied survey analysis to a partnership discussion. Before charting results I identified the decision, selected relevant responses and kept the sample context visible.'],
  ],
}
