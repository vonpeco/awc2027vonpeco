import type { CriteriaPack } from "./types";

type Prompt = { title: string; group: string; note?: string };
const promptRows: Array<[string, string, string?]> = [
["Watch a 90's TV Series","Format"],["Watch a second 90's TV Series","Format"],["Watch a 90's Movie","Format"],["Watch a second 90's Movie","Format"],["Watch a 90's OVA","Format"],["Watch a second 90's OVA","Format"],["Watch a 90's Special","Format"],["Watch a second 90's Special","Format"],["Watch a 90's prequel/sequel","Related anime"],["Watch an anime related to another 90's series","Related anime","Can be a Side Story, Alternative Version/Setting, Summary, etc; Excludes Sequels/Prequels."],
["Watch a 90's and Action anime","Genre / theme"],["Watch a 90's and Adventure anime","Genre / theme"],["Watch a 90's and Comedy anime","Genre / theme"],["Watch a 90's and Drama anime","Genre / theme"],["Watch a 90's and Fantasy anime","Genre / theme"],["Watch a 90's and Historical anime","Genre / theme"],["Watch a 90's and Mecha anime","Genre / theme"],["Watch a 90's and Mystery anime","Genre / theme"],["Watch a 90's and Romance anime","Genre / theme"],["Watch a 90's and School anime","Genre / theme"],["Watch a 90's and Sci-Fi anime","Genre / theme"],["Watch a 90's and Slice of Life anime","Genre / theme"],["Watch a 90's and Supernatural anime","Genre / theme"],["Watch a 90's anime with another genre, theme, or demographic not listed above","Genre / theme","Must be listed on the anime page on MAL."],
["Watch a 90's anime that started airing in Winter","Season","Began airing during January, February or March."],["Watch a 90's anime that started airing in Spring","Season","Began airing during April, May or June."],["Watch a 90's anime that started airing in Summer","Season","Began airing during July, August or September."],["Watch a 90's anime that started airing in Fall","Season","Began airing during October, November or December."],
["Watch a 90's anime that started airing between 1990 and 1992","Start year"],["Watch a 90's anime that started airing between 1993 and 1995","Start year"],["Watch a 90's anime that started airing between 1996 and 1999","Start year"],
["Watch a 90's anime with 10 episodes or less","Episode count"],["Watch a 90's anime with 11 to 30 episodes","Episode count"],["Watch a 90's anime with 31 to 50 episodes","Episode count"],["Watch a 90's anime with 51 episodes or more","Episode count"],["Watch a 90's anime with episodes that are 15 minutes or less each","Episode count","Must have more than one episode."],
["Watch an Original 90's anime","Source"],["Watch a 90's anime adapted from a Manga","Source","Does not include 4-koma Manga or Web Manga."],["Watch a 90's anime adapted from a Novel or Book","Source","Does not include Light Novel, Visual Novel or Picture Book."],["Watch a 90's anime adapted from another source not mentioned above","Source"],
["Watch a 90's anime with less than 10,000 members","MAL members","Screenshots are suggested."],["Watch a 90's anime with between 10,000 and 30,000 members","MAL members","Screenshots are suggested."],["Watch a 90's anime with more than 30,000 members","MAL members","Screenshots are suggested."],
["Watch a 90's anime rated 6.50 or higher","MAL score"],["Watch a 90's anime rated lower than 6.50","MAL score"],
["Watch a 90's anime rated G, PG or PG-13","Content rating",'Rating is "G - All Ages", "PG - Children" or "PG-13 - Teens 13 or older".'],["Watch a 90's anime rated R, R+ or Rx","Content rating",'Rating is "R - 17+ (violence & profanity)", "R+ - Mild Nudity" or "Rx - Hentai".'],
["Watch a 90's anime with a non-alphanumeric character in the main title","Title","Non-alphanumeric characters means any character other than letters, numbers and blank spaces."],["Watch a 90's anime with a non-Japanese main title","Title","Must not contain any Japanese word in the main title listed on MAL. Any other language can be used: English, Korean, Chinese and so on. Made up words can't be used."],["Watch a 90's anime where the first letter of the main title matches the first letter of your username","Title / username","If your username starts with something other than a letter, you may skip that character up to your first letter."],["Watch a 90's anime where the first letter of the main title matches the last letter of your username","Title / username","If your username ends with something other than a letter, you may skip that character up to your last letter."]
];
const prompts: Prompt[] = promptRows.map(([title,group,note])=>({title,group,note}));

export const OFFICIAL_90S_RULES = {
  eligibility: "Only use anime that began airing in the 1990's: 1990–1999. A series only needs to have started airing in one of those years; it may have ended in a later year.",
  difficulties: [{name:"Easy",count:15},{name:"Medium",count:25},{name:"Hard",count:35}],
  difficultyNote: "There are extra requirements; you only need to do those required by your difficulty. No second run (x2) available.",
  completed: "Previously completed series aren't allowed, except for Easy difficulty the first time through. Make all previously completed entries in italics. Series previously started but not finished may be used. Airing series may be used, but you must complete them; you can only turn in the challenge after the series has finished airing.",
  format: "Any type is allowed, but must be equal to or longer than 15 minutes total.",
  dates: 'Your challenge "Starting Date" is the day you post. Add the start and end dates to any anime used for the challenges.',
  reuse: "You cannot use the same entry more than once across all difficulties.",
  screenshotNote: "Screenshots are suggested for criteria 41–43."
};

const originalText = [
"Only use anime that began airing in the 1990's (1990–1999). A series only needs to have started airing in one of those years; it may have ended in a later year.",
"Difficulties: Easy 15 series; Medium 25 series; Hard 35 series. Extra requirements apply only to your selected difficulty. No second run (x2) available.",
"Previously completed series are not allowed, except for Easy difficulty the first time through. Mark previously completed entries in italics. Previously started but unfinished series may be used. Airing series may be used but must be completed before turning in the challenge.",
"Any type is allowed, minimum 15 minutes total.",
'Challenge "Starting Date" is the day you post. Add start and end dates to every anime used.',
"No entry may be used more than once across all difficulties.",
...prompts.flatMap((p,i)=>[`${i+1}. ${p.title}`,...(p.note?[p.note]:[])])
].join("\n\n");

export function createOfficial90sPack(): CriteriaPack {
  const now = new Date().toISOString();
  return {
    id: "official-90s-decade-51", challengeId: "90s-decade",
    title: "90's Decade · 51 consignas",
    source: "official_community", originalText, officialRules: OFFICIAL_90S_RULES,
    criteria: prompts.map((p,i)=>({
      id:`90s-${String(i+1).padStart(2,"0")}`,order:i,sourceText:p.title+(p.note?"\n"+p.note:""),
      title:p.title,group:p.group,difficulty:["easy","medium","hard"],
      validationMode:"manual",automaticRule:null,manualInstructions:p.note??"",
      status:"not_started",assignedAnimeIds:[],notes:"",evidenceIds:[]
    })),
    createdAt:now,updatedAt:now
  } as CriteriaPack;
}
