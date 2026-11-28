// Choose first-run defaults once; an existing choice (including silence) remains the user's choice.
export function initialFavourites(read,arenaCount,songCount,random=Math.random,available=null){
 const pick=n=>Math.min(n-1,Math.max(0,Math.floor(random()*n)));
 const background=read('ff-favbg')??read('ff-bg'),song=read('ff-favsong')??read('ff-music');
 const randomArena=count=>available?available[pick(available.length)]:pick(count);
 const bg=background===null?randomArena(arenaCount):Number(background),music=song===null?randomArena(songCount):Number(song);
 return {bg:Number.isInteger(bg)&&bg>=0&&bg<arenaCount?bg:0,music:Number.isInteger(music)&&music>=-1&&music<songCount?music:randomArena(songCount)};
}
