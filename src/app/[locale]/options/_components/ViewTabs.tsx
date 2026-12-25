"use client";

import { memo, useRef } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useBackendData } from "../../../../lib/context/BackendDataContext";
import { useHydrated } from "../../../../lib/useHydrated";
import type { ViewTab } from "./types";

export type OptionsView = "chain" | "positions" | "orders" | "history";

interface ViewTabsProps {
  active: OptionsView;
  onChange: (view: OptionsView) => void;
  counts?: Partial<Record<OptionsView, number>>;
}

const VIEWS: OptionsView[] = ["chain", "positions", "orders", "history"];

export function ViewTabs({ active, onChange, counts }: ViewTabsProps) {
  const t = useTranslations("options");

  return (
    <div
      role="tablist"
      aria-label={t("views.label")}
      className="flex items-center gap-1 border-b border-border"
    >
      {VIEWS.map((view) => {
        const isActive = active === view;
        const count = counts?.[view];
        return (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={t(`views.${view}`)}
            onClick={() => onChange(view)}
            className={cn(
              "relative px-3 py-2 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{t(`views.${view}`)}</span>
            {typeof count === "number" && count > 0 && (
              <span
                aria-hidden="true"
                className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs"
              >
                {count}
              </span>
            )}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-0.5 bg-primary"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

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
