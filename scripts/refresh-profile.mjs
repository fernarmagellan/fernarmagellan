// Generate the profile cards from publicly visible GitHub data.
// Run: GH_TOKEN=... node scripts/refresh-profile.mjs
import { mkdir, writeFile } from "node:fs/promises";
const render = function(snapshot) {
  const esc = x => String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const {days, total, repos, stars, languages}=snapshot;
  const pal={"HTML":"#e34c26","Python":"#3572a5","Rust":"#dea584","Dart":"#00b4ab","C#":"#178600","C++":"#f34b7d","C":"#555555","JavaScript":"#f1e05a","TypeScript":"#3178c6","Shell":"#89e051","Go":"#00add8","Other":"#8b949e"};
  const base=`<svg xmlns="http://www.w3.org/2000/svg" width="760"`;
  const font=`font-family="ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace"`;
  const text = (x,y,s,size=12,color="#c9d1d9",weight="400",anchor="start")=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
  const badge=(x,y,w,h)=>`<rect x="${x+.5}" y="${y+.5}" width="${w-1}" height="${h-1}" rx="8" fill="#10151c" stroke="#30363d"/>`;
  const fmt=n=>Number(n).toLocaleString("en-US");
  const first=new Date(days[0].date+"T00:00:00Z");
  const origin=new Date(first);origin.setUTCDate(first.getUTCDate()-first.getUTCDay());
  const index=d=>Math.round((new Date(d+"T00:00:00Z")-origin)/86400000);
  const cols=Math.floor(index(days.at(-1).date)/7)+1;
  if(cols<50||cols>55)throw Error("Unexpected contribution calendar width: "+cols);
  const step=13, x0=Math.round((760-cols*step)/2), y0=47;
  const xy=(c,r)=>[x0+c*step+5,y0+r*step+5];
  const path=[], points=[];
  for(let r=0;r<7;r++)for(let i=0;i<cols;i++){const c=r%2?cols-1-i:i;points.push(xy(c,r));}
  for(let i=0;i<points.length;i++)path.push((i?"L":"M")+points[i].join(" "));
  const length=(points.length-1)*step, duration=36;
  const css=[
  `.snake{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:68 ${length+200};animation:move ${duration}s linear infinite;}`,
  `.head{stroke-dasharray:10 ${length+258};animation:head ${duration}s linear infinite;}`,
  `@keyframes move{from{stroke-dashoffset:68}to{stroke-dashoffset:${-length}}}`,
  `@keyframes head{from{stroke-dashoffset:10}to{stroke-dashoffset:${-length-58}}}`,
  `@media (prefers-reduced-motion:reduce){.snake,.head{display:none}.active{animation:none!important}}`];
  const green=["#202831","#124523","#196c35","#2ea043","#56d364"];
  let cells="", labels="";
  const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const months=new Map();
  for(const d of days){
    const n=index(d.date), c=Math.floor(n/7), r=n%7, px=x0+c*step, py=y0+r*step;
    const date=new Date(d.date+"T00:00:00Z");
    if(date.getUTCDate()===1||!months.size)months.set(c,monthNames[date.getUTCMonth()]);
    cells+=`<rect x="${px}" y="${py}" width="10" height="10" rx="2" fill="${green[0]}"/>`;
    if(d.count>0||d.level>0){
      const lvl=d.level??Math.min(4,Math.ceil(d.count/2));
      const pos=(r*cols+(r%2?cols-1-c:c))*step;
      const pct=Math.min(98.5, Math.max(.15,100*(pos+68-10)/(length+68)));
      const name=`eat${n}`;
      css.push(`@keyframes ${name}{0%,${pct.toFixed(3)}%{opacity:1}${Math.min(99,pct+.09).toFixed(3)}%,99%{opacity:0}100%{opacity:1}}`);
      cells+=`<rect class="active" style="animation:${name} ${duration}s linear infinite" x="${px}" y="${py}" width="10" height="10" rx="2" fill="${green[Math.max(1,Math.min(4,lvl))]}"/>`;
    }
  }
  let last=-10;for(const [c,m] of months){if(c-last>=3&&x0+c*step+26<760){labels+=text(x0+c*step,39,m,10,"#8b949e");last=c;}}
  const activity=`${base} height="151" viewBox="0 0 760 151" role="img" aria-label="${fmt(total)} contributions in the last year"><title>${fmt(total)} contributions in the last year</title><style>${css.join("\n")}</style><g ${font}>${badge(0,0,760,151)}${text(19,23,"Contribution activity",13,"#e6edf3","600")}${text(741,23,`${fmt(total)} contributions · last year`,11,"#8b949e","400","end")}${labels}${cells}<path class="snake" d="${path.join(" ")}" stroke="#a78bfa" stroke-width="8"/><path class="snake head" d="${path.join(" ")}" stroke="#e0d7ff" stroke-width="8"/>${text(19,139,"Less",9,"#8b949e")}${green.map((g,i)=>`<rect x="${51+i*13}" y="130" width="10" height="10" rx="2" fill="${g}"/>`).join("")}${text(121,139,"More",9,"#8b949e")}</g></svg>`;
  const active=days.filter(d=>d.count>0||d.level>0).length;
  const entries=Object.entries(languages).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const top=entries.slice(0,5);if(entries.length>5)top.push(["Other",entries.slice(5).reduce((a,b)=>a+b[1],0)]);
  const sum=entries.reduce((a,b)=>a+b[1],0);
  let left=333, bar="";
  for(const [lang,n] of top){let w=sum?n/sum*408:0;bar+=`<rect x="${left.toFixed(2)}" y="42" width="${w.toFixed(2)}" height="9" fill="${pal[lang]??"#8b949e"}"/>`;left+=w;}
  const rows=top.map(([lang,n],i)=>{const x=333+(i%2)*209,y=78+Math.floor(i/2)*28;return `<circle cx="${x+4}" cy="${y-4}" r="4" fill="${pal[lang]??"#8b949e"}"/>${text(x+16,y,lang,12)}${text(x+183,y,fmt(n),12,"#8b949e","400","end")}`}).join("");
  const stats=`${base} height="153" viewBox="0 0 760 153" role="img" aria-label="GitHub stats and primary repository languages"><title>GitHub stats and primary repository languages</title><defs><clipPath id="bar"><rect x="333" y="42" width="408" height="9" rx="4.5"/></clipPath></defs><g ${font}>${badge(0,0,300,153)}${badge(314,0,446,153)}${text(19,25,"GitHub stats",13,"#e6edf3","600")}${text(19,56,"Public repositories",12)}${text(281,56,fmt(repos),16,"#79c0ff","600","end")}${text(19,86,"Stars earned",12)}${text(281,86,fmt(stars),16,"#79c0ff","600","end")}${text(19,116,"Active days · last year",12)}${text(281,116,fmt(active),16,"#79c0ff","600","end")} ${text(333,25,"Languages",13,"#e6edf3","600")}${text(741,25,"by public repository",10,"#8b949e","400","end")}<rect x="333" y="42" width="408" height="9" rx="4.5" fill="#202831"/><g clip-path="url(#bar)">${bar}</g>${rows||text(333,80,"No primary languages yet",12,"#8b949e")}</g></svg>`;
  return {"assets/activity.svg":activity,"assets/stats.svg":stats};
};

const login = process.env.GITHUB_REPOSITORY_OWNER || "fernarmagellan";
const token = process.env.GH_TOKEN;

async function json(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Accept: "application/vnd.github+json", ...(token ? {Authorization: "Bearer " + token} : {}), ...options.headers }
  });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).pathname}`);
  return response.json();
}

async function calendar() {
  // Read exactly the calendar visible on the public profile (not private repository data).
  const response = await fetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`);
  if (!response.ok) throw new Error("GitHub contribution calendar unavailable: " + response.status);
  const html = await response.text();
  const attr = (tag,key)=>tag.match(new RegExp("\\b"+key+'="([^"]+)"'))?.[1];
  const tooltip = new Map();
  for (const match of html.matchAll(/<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/g)) {
    const id = attr(match[1], "for");
    const t = match[2].replace(/<[^>]*>/g, "").trim();
    const count = t.match(/([\d,]+) contribution/);
    if (id && (count || /No contributions/i.test(t))) tooltip.set(id, count ? Number(count[1].replace(/,/g,"")) : 0);
  }
  const days = [];
  for (const {0:tag} of html.matchAll(/<td\b[^>]*data-date="[^"]+"[^>]*>/g)) {
    const date = attr(tag, "data-date"), level = Number(attr(tag, "data-level")), id = attr(tag, "id");
    const count = tooltip.get(id);
    if (date && Number.isInteger(level) && count !== undefined) days.push({date, level, count});
  }
  days.sort((a,b)=>a.date.localeCompare(b.date));
  if (days.length < 350 || new Set(days.map(d=>d.date)).size !== days.length) throw new Error("Incomplete contribution calendar");
  return {days,total:days.reduce((n,d)=>n+d.count,0)};
}

async function graphqlCalendar() {
  if (!token) throw new Error("A GitHub token is required for the GraphQL fallback");
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
  const result = await json("https://api.github.com/graphql", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,variables:{login}})});
  const data = result.data?.user?.contributionsCollection?.contributionCalendar;
  if (!data) throw new Error("GraphQL contribution calendar unavailable");
  const levels = {NONE:0,FIRST_QUARTILE:1,SECOND_QUARTILE:2,THIRD_QUARTILE:3,FOURTH_QUARTILE:4};
  const days = data.weeks.flatMap(w=>w.contributionDays).map(d=>({date:d.date,count:d.contributionCount,level:levels[d.contributionLevel]??1}));
  if (days.length < 350) throw new Error("Incomplete contribution calendar");
  return {days,total:data.totalContributions};
}

async function repositories() {
  let all=[];
  for(let page=1;;page++){
    const batch=await json(`https://api.github.com/users/${encodeURIComponent(login)}/repos?type=owner&per_page=100&page=${page}`);
    if (!Array.isArray(batch)) throw new Error("Unexpected public repositories response");
    all.push(...batch.filter(r=>!r.private));
    if(batch.length<100) break;
  }
  const languages={};
  for(const repo of all) if(repo.language) languages[repo.language]=(languages[repo.language]||0)+1;
  return {repos:all.length,stars:all.reduce((n,r)=>n+r.stargazers_count,0),languages};
}

async function main() {
  let activity;
  try { activity=await calendar(); }
  catch(e) { console.warn("Public calendar parser: "+e.message+"; using GraphQL fallback."); activity=await graphqlCalendar(); }
  const snapshot={...activity,...await repositories()};
  const files=render(snapshot);
  await mkdir("assets",{recursive:true});
  for (const [path,svg] of Object.entries(files)) await writeFile(path,svg+"\n");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});

