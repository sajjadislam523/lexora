import { beforeAll, describe, expect, it } from "vitest";

import { buildRows } from "@/server/content/build";
import { findLinkers, type LinkerEntry } from "@/writing/analysis/linkers";
import { findMistakes } from "@/writing/analysis/mistakes";
import { tokenise } from "@/writing/analysis/tokens";

import { MemoryLanguageRepository } from "./memory-language-repository";
import { loadPublishedContent } from "./published-content";

/** The draft analysis with the linkers Lexora really publishes (P10.2), rather than a few of them. */
describe("the published linkers", () => {
  let linkers: LinkerEntry[];
  const find = (text: string) => findLinkers(text, tokenise(text), linkers);

  beforeAll(async () => {
    const repository = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
    const hits = await repository.listLinkers();
    const forms = await repository.formsOfSenses(hits.map((hit) => hit.senseId));
    linkers = hits.map((hit) => ({
      ...hit,
      forms: forms.filter((form) => form.senseId === hit.senseId).map((form) => form.form),
    }));
  });

  it("are each found at the start of a sentence, in every form", () => {
    expect(linkers.length).toBeGreaterThan(30);
    for (const { senseId, forms } of linkers) {
      expect(forms.length, senseId).toBeGreaterThan(0);
      for (const form of forms) {
        const written = form[0]!.toUpperCase() + form.slice(1);
        const found = find(`It rose. ${written}, it fell.`);
        expect(
          found.map((finding) => [finding.senseId, finding.occurrences[0]!.text]),
          form,
        ).toEqual([[senseId, written]]);
      }
    }
  });

  it("include exactly five that no function groups, which sum up or restate", () => {
    const ungrouped = linkers.filter((linker) => linker.functions.length === 0);
    expect(ungrouped.map((linker) => linker.headword).sort()).toEqual([
      "in conclusion",
      "in other words",
      "overall",
      "to conclude",
      "to sum up",
    ]);
  });
});

/**
 * Correct sentences that earlier versions of the published patterns flagged, found by the readers
 * of Phase 21. `content:check` can't catch these, because no published text contains them. When a
 * learner's correct sentence is flagged, narrow the pattern and add the sentence here.
 */
const CORRECT = [
  "How can access to the internet be improved?",
  "How can benefit to society be measured?",
  "How can influence on children be reduced?",
  "Who do crimes like this affect most? How many people do crimes affect each year?",
  "The money that charity sales raised from visitors was spent on repairs.",
  "Parents should limit what children can access to the most suitable websites.",
  "Far fewer people had bank accounts 50 years ago, and few women studied accounting 40 years ago.",
  "The disease could affect on average one in five adults.",
  "The table gives information about approximately 40 countries.",
  "Obesity is associated to a large extent with poor diet.",
  "This depends of course on the situation. Farmers would benefit of course.",
  "Another reason of course is cost, and this stems of course from poverty.",
  "The increase resulted to a large extent from immigration.",
  "Their views are different with regard to discipline.",
  "The two charts are broadly equivalent with two exceptions.",
  "This is something individuals can influence on their own.",
  "Doctors refer about 20% of patients to specialists.",
  "Selective schools allow only the most capable to enter.",
  "The state should encourage those who are capable to find work.",
  "Teachers should encourage students who have difficulty to ask for help.",
  "Rich countries must take the lead to reduce emissions.",
  "It seems necessary to me to invest in prevention.",
  "Children use everyday objects to build models. Many people object to pay rises for politicians.",
  "Companies that are responsible to pay for the damage are rare.",
  "One solution often suggested to reduce pollution is a carbon tax.",
  "The first measure I would suggest to reduce congestion is a road charge.",
  "There are many useful apps, and teachers often suggest them to students.",
  "Governments should make measures to protect wildlife a priority.",
  "It is detrimental for children to spend all day indoors.",
  "It is harmful for health workers to work long shifts.",
  "Complaints are most commonly issues with noise.",
  "Much of the older population grew up without the internet.",
  "A large number of people grew up without the internet. Children from poor families grew up quickly.",
  "The two lines moved in contrary directions.",
  "There are regions in which lack of water limits farming.",
  "In many schools lack of funding is the main problem.",
  "Rural schools’ lack of resources is serious. Our friends’ influence on our choices is strong.",
  "The switch from leaded to unleaded petrol improved air quality.",
  "For many money is more important than job satisfaction.",
  "The chart shows how many money transfers were made each year.",
  "The support offered to them a decade ago has gone.",
  "One in five young people believes this. One in three people is worried about the future.",
  "Charity sales raised significantly more than donations.",
  "The region grew significant amounts of rice.",
  "Shoppers today are very value conscious.",
  "The course led to a change in my point of view, which surprised me.",
  "There is still much to discuss about the effects of automation.",
  "What people often discuss about it is its price. The points they discussed about it were minor.",
  "Everything we discussed about pollution was recorded. People discuss about 20 topics a month.",
  "One thing that students discuss about technology is its cost.",
  "What do people discuss about the environment? We discussed about half of the plan.",
  "They discussed about the same number of cases as last year.",
  "The problems the class discussed about the school were minor. What they were discussing about money is unclear.",
  "Issues discussed about the project are listed below. The plan we have discussed about it is new.",
  "The class discussed about half of the book. They have discussed about 20 cases.",
  "What the government discussed about taxes was not made public.",
  "Helping some people feels rewarding. The way a leader treats most people says a lot about society.",
  "Anyone who helps many people believes in kindness. A doctor who treats many people knows how hard it is.",
  "Forest fires due to people have become more common. The payments due to parents have risen.",
  "Services that people can access to this day include libraries.",
  "It is a service everyone can access to their benefit.",
  "The need for helmets is emphasised on safety posters.",
  "There are many decisions that people can influence on their own.",
  "Many people support to this day the use of coal. We should support to the best of our ability those in need.",
  "This essay deals about equally with causes and solutions.",
  "Machines are capable to varying degrees of recognising speech.",
  "Companies suggested to help with the project include two local firms.",
  "What do experts suggest to reduce traffic? The measures that experts suggest to reduce it are cheap.",
  "Patients must fully agree to the statement before they sign it.",
  "The first thing we must discuss about the plan is its cost.",
  "Poor planning can lead to damage. Schools are responsible to support staff in many ways.",
  "People can invest on better terms. We analysed about the same number of samples.",
  "It is harmful for children to stay up late. Residents opposed to the new road met on Monday.",
  "Many influences on young people come from home. The policy benefits to society are clear.",
  "The company extended its reach to 50 countries.",
  // Around "depend from" and "people is" (after v0.22.0), without punctuation where speech has none.
  "It depends, of course, on the budget. The number of people is growing every year.",
  "One of these people is my uncle. The best way to help people is to listen.",
  "Children depend from birth on their parents. Prices depend from the start on demand.",
  "The answer depends from day to day on my mood. It depends, from my point of view, on the cost.",
  "Babies depend from their earliest days on other people.",
  "I think helping people is important because meeting people is fun",
  "Whether we believe people is another matter. Getting to know people is easy here.",
  "How well you know people is more important than how many people you know.",
  "Meeting so many people is tiring. Feeding that many people is expensive.",
  "I think that many people is too many for one room.",
  "Nothing but people is needed. The gap between buildings and people is closing.",
  "A person who understands animals and people has a rare gift.",
  "The life of older people is hard. The number of people in cities who work is rising.",
  "In my city helping people is a tradition. What matters to people is health.",
  "The support on which they depend from the government has been cut.",
  "The money on which students depend from their parents is rarely enough.",
  "The help on which older people depend from their family is unpaid.",
  "The money on which they depend from tourists has dried up.",
  "The income on which hotels depend from tourism disappears in winter.",
  "The income on which farmers depend from this type of farming is falling.",
  "The funds on which schools depend from their budget are limited.",
  "There are many services on which people depend from education to health care.",
  "Everything on which cities depend from water to electricity must be maintained.",
  "The energy on which we depend from fossil fuels will run out.",
  "well it depends from the city it takes about an hour",
  "it depends from my school it takes ten minutes but from work it is longer",
  "well it depends from the way people dress you can usually tell",
  "it depends from how he speaks you can tell he is a teacher",
  "it depends from people I know I hear that the buses are slow",
  "A person who loves nothing but people wants company.",
  "Bringing here other people is not allowed.",
  // Around wrong prepositions (Phase 27).
  "I read it in social media posts. The figure of the US president dominated the news.",
  "The effect of this advantage on older people is small. The dependence of industry on oil is clear.",
  "The rise peaked in 1993. The factors of production are land and labour.",
  "Skills become more relevant with the rise of technology. She insisted in writing on a refund.",
  "We rely in part on imports. Many rely of course on their parents. He relied to a large extent on luck.",
  "Children are dependent from birth on adults. The most concerned of the parents complained.",
  "Everyone involved to date has agreed. The rules apply to a job of any kind.",
  "There was an increase of 5% and then a fall of 200 units. The rise of the internet changed work.",
  "This is a cause for concern. They contributed for the first time. We focused in the main on cost.",
  "What the job requires of a candidate is patience. The table illustrates about half of the results.",
  "What the graph illustrates about energy use is surprising.",
  "This is what the table illustrates about the use of phones.",
  "The harm that smoking can cause to cancer patients is severe.",
  "We should not ignore the distress it caused to crime victims.",
  "Sales increased with 1 in 4 shoppers buying online.",
  "Sales increased with 20 percent of customers buying online.",
  "I applied to a loan company for help. She applied to a job agency in the city.",
  "He applied to several jobs last year. The bank did not approve my friends for a loan.",
  "Problems sometimes arise of this kind. Many of these problems arise of our own making.",
  "If disputes arise of the kind described above, a judge decides.",
  "Many employees contribute for better health insurance.",
  "She played a key role for the development team.",
  "He drafted a response for the complaints department.",
  "Parents should devote enough time for their children to talk about their day.",
  "Schools should devote more resources for children to learn music.",
  "The two graphs are similar as my sample was small.",
  "The figures were very similar as last year was also wet.",
  "The course has consisted from the start of four modules.",
  "The firm made a big contribution for the community centre.",
  "Clean rivers are a major cause for pollution campaigners.",
  "The school changed everything, from how parents get involved to the activities on offer.",
  "On modern roads cars are faster, but cyclists have an advantage on older ones.",
  "Small shops succeed on doing one thing well.",
  "Residents objected against the advice of their lawyers.",
  "The house was adapted with a different lifestyle in mind.",
  "The quote was attributed by the fact checkers to a politician.",
  "The stamp shows the figure of France holding a torch.",
  "She was not interested on learning the price. Life is very different of late.",
  "There has been a steady rise of crime dramas on television.",
  "The region suffered a gradual decline of employment.",
  "The report describes a possible solution of the problem.",
  "The will of the people is clear. Trusting other people has never been easy for me.",
];

describe("the published mistakes", () => {
  it("are found in the ways learners write them", async () => {
    const language = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
    const mistakes = await language.listCheckedMistakes();
    for (const text of [
      "We should discuss about the climate.",
      "We discussed about it.",
      "People often discuss about pollution.",
      "Many people discuss about the environment.",
      "It is useful when students discuss about these topics.",
      "They are discussing about the problem.",
      "We must discuss about it.",
      "Governments need to discuss about the climate.",
      "They were discussing about taxes.",
      "The class discussed about the problem.",
      "Many students discuss about exams.",
      "Parents were discussing about the school.",
      "Politicians always discuss about money.",
      "Yesterday we discussed about the plan.",
      "The government discussed about the law.",
      "They have discussed about this issue.",
      "In my opinion, we should discuss about this problem.",
      "Experts suggest to reduce taxes.",
      "Teachers are responsible to educate children.",
      "Social media affects on teenagers.",
      "The government emphasised on education.",
      "The police combat against drugs.",
      "Everyone can access to education.",
      "Workers benefit of higher wages.",
      "This resulted to unemployment.",
      "Many people thinks this is wrong.",
      "He is capable to work.",
      // From the live test after v0.22.0, some of it without the punctuation a browser leaves out.
      "Many shops depend from tourists.",
      "It depends from the weather.",
      "Success depends from hard work.",
      "well it depends from the person and how much money they have",
      "I think it depends from how much time you have.",
      "I think people is worried.",
      "In my city people is worried.",
      "I like my town because people is very friendly",
      "we need more buses in my opinion people is tired of traffic",
      "I believe that people has too much work.",
      "Nowadays many people is living alone.",
      "In big cities people wants more parks.",
      "In my city, people is worried.",
      "Nowadays, most people has a car.",
      "In my opinion, people is happier in villages.",
      "Young people is worried about jobs.",
      // Phase 27: wrong prepositions.
      "There was a slight drop of unemployment.",
      "Our dependence of technology is growing.",
      "Air pollution can cause to disease.",
      "This can be attributed by the fact that incomes rose.",
      "Exercise contributes for better health.",
      "In 2010, there was a sudden rise of prices.",
      "Prices increased with 20 percent in 2019.",
      "Most families rely of tourism.",
      "Parents should be involved in school, and children rely of them.",
      "The exam consists from three parts.",
      "Life in a city is very different of life in a village.",
      "Many countries are heavily dependent from oil.",
      "They succeeded on improving air quality.",
      "Many residents are concerned of crime.",
      "I'm really interested on music.",
      "it depends in the weather I usually walk",
    ]) {
      expect(findMistakes(text, tokenise(text), mistakes), text).toHaveLength(1);
    }
  });

  it("are found in none of the correct sentences that once broke a pattern", async () => {
    const language = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
    const mistakes = await language.listCheckedMistakes();
    expect(mistakes.length).toBeGreaterThan(150);
    for (const text of CORRECT) {
      expect(findMistakes(text, tokenise(text), mistakes), text).toEqual([]);
    }
  });
});
