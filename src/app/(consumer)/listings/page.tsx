/** 매물 지도 보기 페이지 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styled from "styled-components";

/** ─────────────────────────────────────────
 * 목업 데이터 & 타입
 * 실제에선 서버에서 bounds로 필터링된 목록을 가져오면 됩니다.
 * ───────────────────────────────────────── */
type Listing = {
  id: string;
  title: string;
  price: string;
  addr: string;
  lat: number;
  lng: number;
  img: string;
};

const MOCK_LISTINGS: Listing[] = [
  { id: "A101", title: "전세 2억 5500", price: "2.55억", addr: "무주읍 적천로 343", lat: 35.0, lng: 127.0, img: "/images/house1.jpg" },
  { id: "B202", title: "전세 2억 5500", price: "2.55억", addr: "무주읍 적천로 343", lat: 35.002, lng: 127.001, img: "/images/house1.jpg" },
  { id: "C303", title: "전세 2억 5500", price: "2.55억", addr: "무주읍 적천로 343", lat: 34.999, lng: 126.999, img: "/images/house1.jpg" },
];

/** 뷰포트 Bounds 타입(남서-북동) */
type Bounds = { sw: { lat: number; lng: number }; ne: { lat: number; lng: number } };

/** ─────────────────────────────────────────
 * 페이지 컴포넌트
 * ───────────────────────────────────────── */
export default function ListingsPage() {
  const router = useRouter();

  /** 지도 상태 */
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: 35.0, lng: 127.0 });
  const [bounds, setBounds] = useState<Bounds | null>(null);

  /** UI 상태 */
  const [isListOpen, setIsListOpen] = useState(true);                // 리스트 열림/닫힘
  const [selectedId, setSelectedId] = useState<string | null>(null); // 특정 매물만 보기(마커 선택 시)
  const lastMoveAt = useRef<number>(0);

  /** 지도 범위 내 매물 계산 */
  const listingsInView = useMemo(() => {
    if (!bounds) return MOCK_LISTINGS;
    return MOCK_LISTINGS.filter((l) =>
      l.lat >= bounds.sw.lat &&
      l.lat <= bounds.ne.lat &&
      l.lng >= bounds.sw.lng &&
      l.lng <= bounds.ne.lng
    );
  }, [bounds]);

  /** 선택된 매물만 리스트에 노출 */
  const visibleList = useMemo(() => {
    if (selectedId) return listingsInView.filter((l) => l.id === selectedId);
    return listingsInView;
  }, [listingsInView, selectedId]);

  /** 지도 이동 시: 리스트 닫고 “목록보기”만 표시 */
  const handleMapMove = (newCenter: { lat: number; lng: number }, newBounds: Bounds) => {
    setCenter(newCenter);
    setBounds(newBounds);
    setIsListOpen(false);
    setSelectedId(null);
    lastMoveAt.current = Date.now();
  };

  /** 마커 클릭 시: 해당 매물만 리스트에 표시 + 리스트 펼치기 */
  const handleMarkerClick = (id: string) => {
    setSelectedId(id);
    setIsListOpen(true);
  };

  /** ‘목록보기’ 클릭: 리스트 펼치기 */
  const openList = () => setIsListOpen(true);

  /** ‘전체 매물 n’ 클릭: 단일 선택 해제 */
  const clearSelection = () => setSelectedId(null);

  /** 리스트 아이템 클릭 시: 곧바로 상세 페이지 이동 */
  const goDetail = (id: string) => router.push(`/listings/${id}`);

  return (
    <Wrap>
      <TopBar>
        <Title>지역 매물 지도</Title>
        <IconBtn aria-label="검색">🔍</IconBtn>
      </TopBar>

      <MapWrap>
        {/* 실제 지도 라이브러리로 교체 (Kakao, Naver, Mapbox, Google 등) */}
        <MockMap
          center={center}
          listings={MOCK_LISTINGS}
          onMove={handleMapMove}
          onMarkerClick={handleMarkerClick}
        />

        {/* 지도 이동 후 리스트가 닫혀있을 때 떠 있는 버튼 */}
        {!isListOpen && (
          <FloatingBar>
            <FloatingButton onClick={openList}>목록보기</FloatingButton>
          </FloatingBar>
        )}
      </MapWrap>

      {/* 리스트 영역 */}
      <ListPanel $open={isListOpen}>
        <ListHeader>
          <span
            onClick={clearSelection}
            role="button"
            tabIndex={0}
            style={{ cursor: selectedId ? "pointer" : "default", opacity: selectedId ? 1 : 0.6 }}
          >
            전체 매물 {listingsInView.length}
          </span>
          {selectedId && <Badge>선택됨: {selectedId}</Badge>}
        </ListHeader>

        <List>
          {visibleList.map((l) => (
            <ListItem key={l.id} onClick={() => goDetail(l.id)}>
              <Thumb src={l.img} alt={l.title} />
              <Info>
                <h3>{l.title}</h3>
                <p>{l.addr}</p>
                <Meta>쓰리룸, 1층, 역 가까움</Meta>
              </Info>
            </ListItem>
          ))}
          {visibleList.length === 0 && <Empty>이 영역에는 매물이 없어요.</Empty>}
        </List>
      </ListPanel>
    </Wrap>
  );
}

/** ─────────────────────────────────────────
 * 목업 지도 컴포넌트
 * 실제 서비스에선 Kakao/Naver/Mapbox/Google로 교체하세요.
 * onMove은 지도 드래그/줌에 맞춰 bounds 갱신, onMarkerClick은 마커 선택.
 * ───────────────────────────────────────── */
function MockMap({
  center,
  listings,
  onMove,
  onMarkerClick,
}: {
  center: { lat: number; lng: number };
  listings: Listing[];
  onMove: (c: { lat: number; lng: number }, b: Bounds) => void;
  onMarkerClick: (id: string) => void;
}) {
  // 화면 크기/zoom에 맞춘 임시 bounds(데모용)
  useEffect(() => {
    const b: Bounds = {
      sw: { lat: center.lat - 0.003, lng: center.lng - 0.003 },
      ne: { lat: center.lat + 0.003, lng: center.lng + 0.003 },
    };
    onMove(center, b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // mount 시 1회 초기 bounds 설정

  return (
    <MockMapBox>
      <p>🗺️ (Mock Map) 지도 드래그/줌 대신 아래 버튼을 눌러보세요.</p>
      <MapButtons>
        <button
          onClick={() =>
            onMove(
              { lat: center.lat + 0.0015, lng: center.lng + 0.0015 },
              {
                sw: { lat: center.lat - 0.001, lng: center.lng - 0.001 },
                ne: { lat: center.lat + 0.004, lng: center.lng + 0.004 },
              }
            )
          }
        >
          지도 이동(예시)
        </button>
        {listings.map((l) => (
          <button key={l.id} onClick={() => onMarkerClick(l.id)}>
            마커 클릭: {l.id}
          </button>
        ))}
      </MapButtons>
    </MockMapBox>
  );
}

/** ─────────────────────────────────────────
 * styled-components (컴포넌트 아래에 배치)
 * ───────────────────────────────────────── */
const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #fff;
`;

const TopBar = styled.header`
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  border-bottom: 1px solid #eee;
`;

const Title = styled.h1`
  font-size: 16px;
  font-weight: 600;
`;

const IconBtn = styled.button`
  position: absolute;
  right: 12px;
  top: 8px;
  height: 32px;
  width: 32px;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
  background: #fff;
`;

const MapWrap = styled.section`
  position: relative;
  height: 360px; /* 모바일 1스크린 정도 */
  background: #f6f7fb;
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
  overflow: hidden;
`;

const FloatingBar = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8px;
  display: flex;
  justify-content: center;
  pointer-events: none;
`;

const FloatingButton = styled.button`
  pointer-events: auto;
  height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid #ddd;
  background: #fff;
  font-weight: 600;
  box-shadow: 0 4px 14px rgba(0,0,0,0.12);
`;

const ListPanel = styled.section<{ $open: boolean }>`
  transition: transform 220ms ease;
  background: #fff;
  padding: 12px 12px 24px;
  transform: translateY(${(p) => (p.$open ? "0" : "calc(100% - 0px)")});
  /* 닫혔을 땐 화면 밖으로 내렸다가 Floating 버튼만 보이게(지도 쪽에 표시) */
`;

const ListHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 12px;
  font-size: 14px;
  font-weight: 600;
`;

const Badge = styled.span`
  background: #f1ecff;
  color: #6e39ff;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
`;

const List = styled.ul`
  display: grid;
  gap: 12px;
`;

const ListItem = styled.li`
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 12px;
  padding: 12px;
  border: 1px solid #eee;
  border-radius: 12px;
  background: #fff;
  cursor: pointer;

  &:hover {
    background: #fafafa;
  }
`;

const Thumb = styled.img`
  width: 88px;
  height: 66px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
`;

const Info = styled.div`
  display: grid;
  gap: 4px;

  h3 { font-size: 15px; font-weight: 700; }
  p  { font-size: 12px; color: #666; }
`;

const Meta = styled.div`
  font-size: 12px;
  color: #8a8a8a;
`;

const Empty = styled.div`
  text-align: center;
  color: #9aa0a6;
  padding: 24px 0;
`;

const MockMapBox = styled.div`
  width: 100%;
  height: 100%;
  background: #eef2f5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 14px;
  color: #555;
`;

const MapButtons = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  button {
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid #ddd;
    background: #fff;
    font-size: 12px;
    cursor: pointer;
  }
`;
