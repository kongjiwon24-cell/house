"use client";

import Link from "next/link";
import styled from "styled-components";

export default function Home() {
  return (
    <Container>
      <Title>부동산 플랫폼</Title>
      <ButtonBox>
        <Button href="/listings">소비자</Button>
        <Button href="/admin">평가사</Button>
      </ButtonBox>
    </Container>
  );
}


const Container = styled.main`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #fff;
`;

const Title = styled.h1`
  font-size: 24px;
  font-weight: bold;
  margin-bottom: 48px;
`;

const ButtonBox = styled.div`
  display: flex;
  gap: 32px;
`;

const Button = styled(Link)`
  width: 128px;
  height: 128px;
  border: 2px solid #000;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 500;
  color: #000;
  text-decoration: none;
  transition: background 0.2s ease;

  &:hover {
    background: #f5f5f5;
  }
`;

