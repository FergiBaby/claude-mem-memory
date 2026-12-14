const fs=require("fs"),path=require("path");
const p=path.join(process.env.HOME,".claude","settings.json");
let s={};try{s=JSON.parse(fs.readFileSync(p,"utf8"))}catch{}
s.hooks=s.hooks||{};
s.hooks.Stop=[{hooks:[{type:"command",command:'bash "$HOME/.claude-mem-sync/save.sh"',timeout:60}]}];
fs.mkdirSync(path.dirname(p),{recursive:true});
fs.writeFileSync(p,JSON.stringify(s,null,2)+"\n");
console.log("stop hook merged into",p);
