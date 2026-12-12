export const replayHold = card => card?.classList.contains('rps-history') ? 2500 : 1500;

export class ResultsReplay {
  constructor(scroller, progress, reducedMotion) {
    Object.assign(this,{scroller,progress,reducedMotion});
    this.index=0;
    this.cursor=0;
    this.cards=[];
    this.cancelled=false;
    this.visible=false;
    for(const event of ['pointerdown','wheel','touchstart','keydown']){
      scroller.addEventListener(event,()=>this.cancel(),{passive:true});
    }
    scroller.addEventListener('scroll',()=>this.syncProgress(),{passive:true});
    if(typeof ResizeObserver==='function')new ResizeObserver(()=>this.layout()).observe(scroller);
  }

  load(cards) {
    this.cards=cards;
    const last=Math.max(0,cards.length-1);
    this.index=Math.min(this.index,last);
    this.cursor=Math.min(this.cursor,last);
    if(this.visible)this.layout();
  }

  enter() {
    this.stop();
    this.visible=true;
    this.cancelled=this.reducedMotion();
    this.scroller.scrollLeft=0;
    this.cursor=0;
    this.mark(0);
    this.layout();
    this.schedule();
  }

  exit() {
    this.stop();
    this.visible=false;
  }

  stop() { clearTimeout(this.timer);this.timer=null; }
  cancel() {
    if(!this.cancelled&&this.visible)this.scroller.scrollTo?.({left:this.scroller.scrollLeft,behavior:'auto'});
    this.cancelled=true;
    this.stop();
  }

  layout() {
    if(!this.visible||!this.cards.length)return;
    const first=this.cards[0],last=this.cards.at(-1);
    const labelWidth=this.scroller.querySelector?.('.cg-lab')?.offsetWidth||(first.offsetLeft||0);
    const lane=this.scroller.clientWidth-labelWidth;
    this.scroller.style.setProperty?.('--replay-cast',labelWidth+'px');
    this.scroller.style.setProperty?.('--replay-lane',lane+'px');
    const leading=globalThis.getComputedStyle?.(this.scroller).getPropertyValue('--replay-leading-align').trim()==='1';
    const lead=leading?6:Math.max(6,(lane-(first.offsetWidth||0)-14)/2);
    this.scroller.style.setProperty?.('--replay-lead',lead+'px');
    const tail=Math.max(0,lane-lead-(last.offsetWidth||0)-8);
    this.scroller.style.setProperty?.('--replay-tail',tail+'px');
    if(!this.cancelled)this.scroller.scrollLeft=this.offset(this.cards[this.cursor]);
    this.syncProgress();
  }

  offset(card) {
    return card ? Math.max(0,(card.offsetLeft||0)-(this.cards[0].offsetLeft||0)) : 0;
  }

  syncProgress() {
    if(!this.visible||!this.cards.length)return;
    const x=this.scroller.scrollLeft;
    const closest=this.cards.reduce((best,card,i)=>Math.abs(this.offset(card)-x)<Math.abs(this.offset(this.cards[best])-x)?i:best,0);
    if(this.markedCard!==this.cards[closest])this.mark(closest);
  }

  mark(index) {
    if(!this.cards[index]){
      this.progress.hidden=true;
      return;
    }
    this.index=index;
    this.markedCard=this.cards[index];
    for(const [i,card] of this.cards.entries())card.classList.toggle('replay-active',i===index);
    this.progress.hidden=false;
    this.progress.textContent=(index+1)+' / '+this.cards.length+' · '+this.cards[index].dataset.roundLabel;
  }

  schedule() {
    if(!this.visible||this.cancelled||this.cursor>=this.cards.length-1)return;
    this.timer=setTimeout(()=>{
      this.timer=null;
      if(!this.visible||this.cancelled)return;
      this.cursor++;
      const left=this.offset(this.cards[this.cursor]);
      if(typeof this.scroller.scrollTo==='function')this.scroller.scrollTo({left,behavior:'smooth'});
      else this.scroller.scrollLeft=left;
      this.syncProgress();
      this.schedule();
    },replayHold(this.cards[this.cursor]));
    this.timer?.unref?.();
  }
}
