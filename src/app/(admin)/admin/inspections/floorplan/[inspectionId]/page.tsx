"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styled from "styled-components";

/* ================= types ================= */
type Region = {
  id: string;
  name: string;
  areaText: string;
  x: number; y: number; w: number; h: number;
  rotate: 0 | 90 | 180 | 270;
};
type ObjType =
  | "door" | "window" | "bed" | "sofa" | "table"
  | "sink" | "closet" | "plant" | "chair" | "etc";
type ObjItem = {
  id: string; type: ObjType; x: number; y: number; w: number; h: number; rotate?: 0|90|180|270;
};

/* ================= utils ================= */
const makeId = () => Math.random().toString(36).slice(2, 9);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
type Rect = { left: number; top: number; right: number; bottom: number };
const toRect = (x:number,y:number,w:number,h:number): Rect => ({ left:x, top:y, right:x+w, bottom:y+h });
const rectsOverlap = (a:Rect,b:Rect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/* ================= page ================= */
type Props = { params: { inspectionId: string } };

export default function FloorplanPage({ params }: Props) {
  const { inspectionId } = params;
  const router = useRouter();

  const storageKey = useMemo(() => `floorplan:${inspectionId}`, [inspectionId]);

  const [regions, setRegions] = useState<Region[]>([]);
  const [objects, setObjects] = useState<ObjItem[]>([]);
  const [showPalette, setShowPalette] = useState(false);
  const [showRegionModal, setShowRegionModal] = useState(false);

  const [selected, setSelected] = useState<{kind:"region"|"object"; id:string} | null>(null);

  // 옵션 시트(편집/회전/삭제)
  const [optionFor, setOptionFor] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editArea, setEditArea] = useState("");

  // 구역 추가 모달 입력
  const [regionName, setRegionName] = useState("거실");
  const [regionArea, setRegionArea] = useState("22m²");

  // 드래그
  const dragRef = useRef<{
    kind: "region"|"object"|null; id: string|null;
    offsetX: number; offsetY: number;
    lastSafeX: number; lastSafeY: number;
    moved: boolean;
  }>({ kind:null, id:null, offsetX:0, offsetY:0, lastSafeX:0, lastSafeY:0, moved:false });

  const canvasRef = useRef<HTMLDivElement>(null);

  /* ---------- load ---------- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setRegions(parsed.regions ?? []);
        setObjects(parsed.objects ?? []);
      } else {
        setRegions([]); setObjects([]);
      }
    } catch {}
  }, [storageKey]);

  const save = () => {
    localStorage.setItem(storageKey, JSON.stringify({ regions, objects }));
    alert("평면도를 저장했습니다.");
  };

  /* ---------- keyboard: rotate / delete ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeSelected();
      }
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        selected.kind === "region" ? rotateRegion(selected.id, 90) : rotateObject(selected.id, 90);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  /* ---------- helpers ---------- */
  const findFreeSpot = (w:number,h:number) => {
    const c = canvasRef.current?.getBoundingClientRect();
    const cw = (c?.width ?? 420);
    const ch = (c?.height ?? 420);
    const pad = 0;                 // 🔄 내부 테두리 제거 → 패딩 0
    const step = 10;
    for (let y=pad; y<=ch-h; y+=step) {
      for (let x=pad; x<=cw-w; x+=step) {
        const cand = toRect(x,y,w,h);
        if (!regions.some(r => rectsOverlap(cand, toRect(r.x,r.y,r.w,r.h)))) return {x,y};
      }
    }
    return {x:pad,y:pad};
  };

  const addRegion = () => {
    const w = 160, h = 100;
    const { x, y } = findFreeSpot(w, h);
    const id = makeId();
    setRegions(p => [...p, { id, name: regionName || "구역", areaText: regionArea || "", x, y, w, h, rotate: 0 }]);
    setShowRegionModal(false);
    setSelected({ kind: "region", id });
  };

  const addObject = (type: ObjType) => {
    const c = canvasRef.current?.getBoundingClientRect();
    const cx = (c?.width ?? 420) / 2, cy = (c?.height ?? 420) / 2;
    const base: Record<ObjType, { w:number; h:number }> = {
      door:{w:36,h:16}, window:{w:60,h:12}, bed:{w:70,h:40}, sofa:{w:70,h:30},
      table:{w:54,h:34}, sink:{w:50,h:26}, closet:{w:40,h:30},
      plant:{w:22,h:22}, chair:{w:26,h:26}, etc:{w:30,h:30},
    };
    const sz = base[type];
    const id = makeId();
    setObjects(p => [...p, { id, type, x: cx - sz.w/2, y: cy - sz.h/2, w: sz.w, h: sz.h, rotate: 0 }]);
    setShowPalette(false);
    setSelected({ kind:"object", id });
  };

  const removeSelected = () => {
    if (!selected) return;
    if (selected.kind === "region") setRegions(rs => rs.filter(r => r.id !== selected.id));
    else setObjects(os => os.filter(o => o.id !== selected.id));
    setSelected(null);
    setOptionFor(null);
  };

  const rotateRegion = (id:string, deg:90|180|270) => {
    setRegions(prev => prev.map(r => {
      if (r.id !== id) return r;
      const next = ((r.rotate + deg) % 360) as Region["rotate"];
      const swap = deg % 180 !== 0;
      return { ...r, rotate: next, w: swap ? r.h : r.w, h: swap ? r.w : r.h };
    }));
  };
  const rotateObject = (id:string, deg:90|180|270) => {
    setObjects(prev => prev.map(o => {
      if (o.id !== id) return o;
      const next = (((o.rotate ?? 0) + deg) % 360) as ObjItem["rotate"];
      const swap = deg % 180 !== 0;
      return { ...o, rotate: next, w: swap ? o.h : o.w, h: swap ? o.w : o.h };
    }));
  };

  /* ---------- drag ---------- */
  const onMouseDown = (e:React.MouseEvent, kind:"region"|"object", id:string) => {
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    dragRef.current = {
      kind, id,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      lastSafeX: (kind === "region" ? regions.find(r=>r.id===id)!.x : objects.find(o=>o.id===id)!.x),
      lastSafeY: (kind === "region" ? regions.find(r=>r.id===id)!.y : objects.find(o=>o.id===id)!.y),
      moved:false,
    };
    setSelected({ kind, id });
    setOptionFor(null);
  };

  const onMouseMove = (e:React.MouseEvent) => {
    const d = dragRef.current;
    if (!d.kind || !d.id) return;
    const c = canvasRef.current?.getBoundingClientRect(); if (!c) return;

    const pad = 0; // 🔄 내부 테두리 제거 → 경계 패딩 0
    const maxX = c.width - pad - 1;
    const maxY = c.height - pad - 1;
    const candX = clamp(e.clientX - c.left - d.offsetX, pad, maxX);
    const candY = clamp(e.clientY - c.top - d.offsetY, pad, maxY);

    if (d.kind === "region") {
      const cur = regions.find(r => r.id === d.id)!;
      const rect = toRect(candX, candY, cur.w, cur.h);
      const collide = regions.some(r => r.id !== cur.id && rectsOverlap(rect, toRect(r.x,r.y,r.w,r.h)));
      if (!collide) {
        d.lastSafeX = candX; d.lastSafeY = candY;
        setRegions(prev => prev.map(r => r.id === cur.id ? { ...r, x:candX, y:candY } : r));
      } else {
        setRegions(prev => prev.map(r => r.id === cur.id ? { ...r, x:d.lastSafeX, y:d.lastSafeY } : r));
      }
    } else {
      setObjects(prev => prev.map(o => o.id === d.id ? { ...o, x:candX, y:candY } : o));
      d.lastSafeX = candX; d.lastSafeY = candY;
    }
    d.moved = true;
  };

  const onMouseUp = () => {
    const d = dragRef.current;
    if (d.kind === "region" && !d.moved && selected?.kind === "region" && selected.id === d.id) {
      const r = regions.find(x => x.id === d.id);
      if (r) {
        setEditName(r.name);
        setEditArea(r.areaText);
        setOptionFor(r.id);
      }
    }
    dragRef.current = { kind:null, id:null, offsetX:0, offsetY:0, lastSafeX:0, lastSafeY:0, moved:false };
  };

  /* ---------- option sheet actions ---------- */
  const commitRegionEdit = () => {
    if (!optionFor) return;
    setRegions(prev => prev.map(r => r.id === optionFor ? { ...r, name: editName, areaText: editArea } : r));
    setOptionFor(null);
  };

  const optionPos = (() => {
    if (!optionFor) return null;
    const r = regions.find(x => x.id === optionFor);
    if (!r) return null;
    return { left: r.x + r.w - 6, top: Math.max(6, r.y - 6) };
  })();

  return (
    <Wrap>
      {/* header */}
      <Header>
        <Back href="/admin/inspections/active">‹</Back>
        <Title>평면도 그리기</Title>
        <RightBtns>
          <Ghost onClick={() => router.back()}>취소</Ghost>
          <Primary onClick={save}>저장</Primary>
        </RightBtns>
      </Header>

      {/* canvas */}
      <Canvas
        ref={canvasRef}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onClick={() => { setSelected(null); setOptionFor(null); }}
      >
        {/* ✅ 검은 테두리 제거됨 */}

        {/* regions */}
        {regions.map((r) => (
          <RegionBox
            key={r.id}
            data-selected={selected?.kind === "region" && selected.id === r.id ? "" : undefined}
            style={{ left:r.x, top:r.y, width:r.w, height:r.h, transform:r.rotate?`rotate(${r.rotate}deg)`:undefined }}
            onMouseDown={(e) => onMouseDown(e, "region", r.id)}
            onMouseUp={onMouseUp}
          >
            {/* 글자 역회전(항상 정방향) */}
            <RegionInner style={{ transform: r.rotate ? `rotate(${-r.rotate}deg)` : undefined }}>
              <RegionName>{r.name}</RegionName>
              {r.areaText && <RegionArea>{r.areaText}</RegionArea>}
            </RegionInner>
          </RegionBox>
        ))}

        {/* objects */}
        {objects.map((o) => (
          <Obj
            key={o.id}
            data-selected={selected?.kind === "object" && selected.id === o.id ? "" : undefined}
            data-type={o.type}
            style={{ left:o.x, top:o.y, width:o.w, height:o.h, transform:o.rotate?`rotate(${o.rotate}deg)`:undefined }}
            onMouseDown={(e) => onMouseDown(e, "object", o.id)}
            onMouseUp={onMouseUp}
          >
            {iconFor(o.type)}
          </Obj>
        ))}

        {/* option sheet (region) */}
        {optionFor && optionPos && (
          <OptionSheet style={{ left: optionPos.left, top: optionPos.top }} onClick={(e)=>e.stopPropagation()}>
            <RowLine>
              <SmallLabel>구역명</SmallLabel>
              <SmallInput value={editName} onChange={e=>setEditName(e.target.value)} />
            </RowLine>
            <RowLine>
              <SmallLabel>면적</SmallLabel>
              <SmallInput value={editArea} onChange={e=>setEditArea(e.target.value)} />
            </RowLine>
            <BtnRow>
              <Btn onClick={() => rotateRegion(optionFor, 270)}>↺ 회전</Btn>
              <Btn onClick={() => rotateRegion(optionFor, 90)}>↻ 회전</Btn>
              <DangerBtn onClick={() => { setRegions(rs=>rs.filter(r=>r.id!==optionFor)); setOptionFor(null); }}>삭제</DangerBtn>
            </BtnRow>
            <SheetActions>
              <Ghost onClick={() => setOptionFor(null)}>닫기</Ghost>
              <Primary onClick={commitRegionEdit}>수정 저장</Primary>
            </SheetActions>
          </OptionSheet>
        )}
      </Canvas>

      {/* bottom bar */}
      <BottomBar>
        <Secondary onClick={() => setShowPalette(v=>!v)}>오브젝트</Secondary>
        <Secondary onClick={() => setShowRegionModal(true)}>구역 추가</Secondary>
      </BottomBar>

      {/* palette */}
      {showPalette && (
        <Palette>
          <PaletteTitle>오브젝트 추가</PaletteTitle>
          <PaletteList>
            {paletteItems.map(p => (
              <PaletteBtn key={p.type} onClick={() => addObject(p.type)}>
                <IconWrap>{iconFor(p.type)}</IconWrap>
                <span>{p.label}</span>
              </PaletteBtn>
            ))}
          </PaletteList>
        </Palette>
      )}

      {/* region modal */}
      {showRegionModal && (
        <ModalShade onClick={() => setShowRegionModal(false)}>
          <ModalCard onClick={(e)=>e.stopPropagation()}>
            <ModalTitle>구역 추가</ModalTitle>
            <Field>
              <Label>구역명</Label>
              <Input value={regionName} onChange={e=>setRegionName(e.target.value)} placeholder="거실" />
            </Field>
            <Field>
              <Label>면적</Label>
              <Input value={regionArea} onChange={e=>setRegionArea(e.target.value)} placeholder="22m²" />
            </Field>
            <ModalActions>
              <Ghost onClick={() => setShowRegionModal(false)}>취소</Ghost>
              <Primary onClick={addRegion}>추가</Primary>
            </ModalActions>
          </ModalCard>
        </ModalShade>
      )}
    </Wrap>
  );
}

/* ================= palette/icon ================= */
const paletteItems: Array<{ type: ObjType; label: string }> = [
  { type:"door", label:"문" }, { type:"window", label:"창문" },
  { type:"bed", label:"침대" }, { type:"sofa", label:"소파" }, { type:"table", label:"테이블" },
  { type:"chair", label:"의자" }, { type:"closet", label:"가구" },
  { type:"sink", label:"싱크대" }, { type:"plant", label:"화분" }, { type:"etc", label:"기타" },
];
function iconFor(t: ObjType) {
  switch (t) {
    case "door": return "🚪"; case "window": return "🪟";
    case "bed": return "🛏️"; case "sofa": return "🛋️";
    case "table": return "🛖"; case "chair": return "🪑";
    case "closet": return "📦"; case "sink": return "🚰"; case "plant": return "🪴";
    default: return "▫️";
  }
}

/* ================= styled ================= */
const Wrap = styled.div`height:100vh; display:flex; flex-direction:column; background:#f6f7fb;`;
const Header = styled.div`height:52px; padding:8px 10px; display:flex; align-items:center; gap:10px; background:#fff; border-bottom:1px solid #eee;`;
const Back = styled(Link)`font-size:22px; color:inherit;`;
const Title = styled.div`flex:1; font-weight:700;`;
const RightBtns = styled.div`display:flex; gap:8px;`;
const Ghost = styled.button`height:32px; padding:0 12px; border:1px solid #ddd; background:#fff; border-radius:10px;`;
const Primary = styled.button`height:32px; padding:0 12px; background:#7b3fe4; color:#fff; border:none; border-radius:10px; font-weight:700;`;

const Canvas = styled.div`
  position:relative; flex:1; margin:10px; border-radius:12px; background:#f1f1f5; overflow:hidden;
`;

const RegionBox = styled.div`
  position:absolute; background:#fff; border:3px solid #111; border-radius:2px;
  box-shadow: inset 0 0 0 1px #eee; cursor:grab; user-select:none;
  &[data-selected]{ outline:2px solid #7b3fe4; }
`;
const RegionInner = styled.div`
  width:100%; height:100%;
  display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;
`;
const RegionName = styled.div`font-weight:700;`;
const RegionArea = styled.div`font-size:12px; color:#666;`;

const Obj = styled.div`
  position:absolute; display:flex; align-items:center; justify-content:center;
  background:#fff; border:2px solid #444; border-radius:6px; user-select:none; cursor:move; font-size:16px;
  &[data-selected]{ outline:2px solid #7b3fe4; }
  &[data-type="window"]{ background:#e7f2ff; border-style:dashed; }
  &[data-type="door"]{ background:#fff0e8; }
`;

const BottomBar = styled.div`height:64px; display:flex; gap:10px; padding:10px; background:#fff; border-top:1px solid #eee;`;
const Secondary = styled.button`flex:1; height:44px; border:1px solid #ccc; background:#fff; border-radius:12px; font-weight:600;`;

/* 옵션 시트 */
const OptionSheet = styled.div`
  position:absolute; transform:translate(-100%, -100%);
  width:220px; padding:10px; background:#fff; border:1px solid #e6e6e6; border-radius:12px;
  box-shadow:0 10px 30px rgba(0,0,0,.12); display:flex; flex-direction:column; gap:8px; z-index:10;
`;
const RowLine = styled.div`display:flex; align-items:center; gap:8px;`;
const SmallLabel = styled.div`width:54px; font-size:12px; color:#666;`;
const SmallInput = styled.input`flex:1; height:30px; border:1px solid #ddd; border-radius:8px; padding:0 8px;`;
const BtnRow = styled.div`display:flex; gap:8px;`;
const Btn = styled.button`flex:1; height:30px; border:1px solid #ddd; background:#fff; border-radius:8px;`;
const DangerBtn = styled(Btn)`border-color:#ffb3b3; background:#ffeaea; color:#d33;`;
const SheetActions = styled.div`display:flex; justify-content:flex-end; gap:8px;`;
const Palette = styled.div`position:absolute; left:10px; bottom:74px; width:180px; max-height:60vh; overflow:auto; background:#fff; border:1px solid #e6e6e6; border-radius:12px; padding:10px; box-shadow:0 10px 30px rgba(0,0,0,.08);`;
const PaletteTitle = styled.div`font-weight:700; margin-bottom:8px;`;
const PaletteList = styled.div`display:flex; flex-direction:column; gap:6px;`;
const PaletteBtn = styled.button`display:flex; align-items:center; gap:8px; border:1px solid #eee; background:#fafafa; border-radius:10px; padding:8px; text-align:left;`;
const IconWrap = styled.span`width:22px; display:inline-flex; justify-content:center;`;

const ModalShade = styled.div`position:fixed; inset:0; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center;`;
const ModalCard = styled.div`width:320px; background:#fff; border-radius:12px; padding:16px; box-shadow:0 10px 30px rgba(0,0,0,.2);`;
const ModalTitle = styled.div`font-weight:700; margin-bottom:10px;`;
const Field = styled.div`display:flex; flex-direction:column; gap:6px; & + & { margin-top:10px; }`;
const Label = styled.label`font-size:12px; color:#666;`;
const Input = styled.input`border:1px solid #ddd; border-radius:10px; padding:10px;`;
const ModalActions = styled.div`display:flex; justify-content:flex-end; gap:8px; margin-top:16px;`;
