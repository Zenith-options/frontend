"use client";

import { memo, useRef } from "react";
import { useBackendData } from "../../../../lib/context/BackendDataContext";
import { useHydrated } from "../../../../lib/useHydrated";
import type { ViewTab } from "./types";

interface Props{viewTab:ViewTab;setViewTab:(t:ViewTab)=>void;sym:string;expiryLabel:string;strikes:number;}

const TABS=["chain","positions","strategies","surface"] as const;
const PANEL_ID="options-view-panel";

function ViewTabsImpl({viewTab,setViewTab,sym,expiryLabel,strikes}:Props){
  const hydrated=useHydrated();
  const {positions:backendPositions}=useBackendData();
  const expiry={label:expiryLabel};
  const chain={length:strikes};
  const tabRefs=useRef<Record<ViewTab,HTMLButtonElement|null>>({chain:null,positions:null,strategies:null,surface:null});

  const focusAndSelect=(tab:ViewTab)=>{
    setViewTab(tab);
    tabRefs.current[tab]?.focus();
  };

  const handleKeyDown=(e:React.KeyboardEvent<HTMLButtonElement>,index:number)=>{
    let nextIndex:number|null=null;
    if(e.key==="ArrowRight") nextIndex=(index+1)%TABS.length;
    else if(e.key==="ArrowLeft") nextIndex=(index-1+TABS.length)%TABS.length;
    else if(e.key==="Home") nextIndex=0;
    else if(e.key==="End") nextIndex=TABS.length-1;
    if(nextIndex!==null){
      e.preventDefault();
      focusAndSelect(TABS[nextIndex]);
    }
  };

  return(
          <div style={{display:"flex",borderBottom:"1px solid var(--border-default)",padding:"0 8px",background:"var(--bg-raised)"}}>
            <div role="tablist" aria-label="Options workspace views" style={{display:"flex"}}>
              {TABS.map((tab,index)=>(
                <button
                  key={tab}
                  ref={el=>{tabRefs.current[tab]=el;}}
                  id={`options-tab-${tab}`}
                  role="tab"
                  aria-selected={viewTab===tab}
                  aria-controls={PANEL_ID}
                  tabIndex={viewTab===tab?0:-1}
                  onClick={()=>setViewTab(tab)}
                  onKeyDown={e=>handleKeyDown(e,index)}
                  className="focus-ring"
                  style={{
                    padding:"8px 14px",border:"none",background:"transparent",cursor:"pointer",
                    fontSize:12,fontWeight:500,textTransform:"capitalize",
                    color:viewTab===tab?"var(--text-hi)":"var(--text-lo)",
                    borderBottom:viewTab===tab?"2px solid var(--brand)":"2px solid transparent",
                    marginBottom:-1,
                  }}
                >{tab}{tab==="positions"&&hydrated&&backendPositions.length>0?` (${backendPositions.length})`:""}</button>
              ))}
            </div>
            <div style={{marginLeft:"auto",display:"flex",alignItems:"center",paddingRight:4}}>
              <span style={{fontSize:10,color:"var(--text-lo)"}}>{sym}-USD · {expiry.label} · {chain.length} strikes · Click ask to buy, bid to write</span>
            </div>
          </div>
  );
}
export const ViewTabs=memo(ViewTabsImpl);
