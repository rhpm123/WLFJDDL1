# 틀린그림찾기 게임 프로젝트

두 이미지 간의 차이점을 찾는 웹 기반 게임 프로젝트입니다. 사용자는 서로 다른 두 이미지를 비교하여 차이점을 찾아내고 점수를 획득합니다.

## 프로젝트 개요

이 프로젝트는 웹 기반의 틀린그림찾기 게임을 구현합니다. 주요 기능은 다음과 같습니다:

- 두 이미지 간의 차이점 자동 감지 알고리즘
- 차이점 클릭 시 시각적 피드백 제공
- 타이머 및 점수 시스템
- 힌트 시스템
- 다양한 난이도 및 이미지 세트
- 사용자 인증 및 게임 기록 저장
- 모바일 및 데스크톱 환경 지원

## 기술 스택

- HTML5 / CSS3
- JavaScript (ES6+)
- Canvas API
- Web Workers API
- Firebase (인증, 데이터베이스)

## 프로젝트 구조

```
/
├── index.html              # 메인 HTML 파일
├── css/                    # 스타일시트 파일
│   ├── style.css           # 기본 스타일
│   └── game.css            # 게임 관련 스타일
├── js/                     # JavaScript 파일
│   ├── app.js              # 애플리케이션 진입점
│   ├── modules/            # 모듈화된 코드
│   │   ├── core/           # 핵심 모듈
│   │   ├── detection/      # 차이점 감지 모듈
│   │   ├── game/           # 게임 로직 모듈
│   │   ├── loaders/        # 리소스 로더 모듈
│   │   ├── ui/             # UI 관련 모듈
│   │   └── auth/           # 인증 관련 모듈
│   └── utils/              # 유틸리티 함수
├── images/                 # 이미지 리소스
│   ├── set1/               # 이미지 세트 1
│   ├── set2/               # 이미지 세트 2
│   └── ui/                 # UI 이미지
└── tasks/                  # 작업 관리 파일
    ├── tasks.json          # 작업 계획 목록
    └── task_xxx.txt        # 개별 작업 상세 설명
```

## 개발 로드맵

### Phase 1: 기본 게임 메커니즘 구현
- 프로젝트 초기 설정 및 구조 설계
- 이미지 로딩 및 캔버스 설정
- 기본 차이점 감지 알고리즘 구현
- 기초적인 게임 UI 및 상호작용 구현
- 코드 모듈화 및 리팩토링

### Phase 2: 핵심 게임 기능 개발
- 의존성 관리 시스템 구현
- 이미지 세트 확장 및 관리 시스템 구현
- 차이점 마커 시스템 구현
- 게임 상태 관리 및 진행 논리 구현
- 힌트 시스템 개발
- 타이머 및 점수 시스템 구현
- 난이도 설정 구현

### Phase 3: 사용자 경험 개선
- Firebase 인증 시스템 통합
- 사용자 프로필 관리 시스템 구현
- 게임 데이터 저장 및 검색 시스템 구현
- 사용자 통계 및 기록 관리 기능 구현
- 성능 최적화 및 디버깅 도구 구현
- 모바일 기기 최적화 구현

### Phase 4: 확장 및 향상
- 추가 이미지 세트 및 난이도 레벨 구현
- 테마와 UI 커스터마이징 기능 구현
- 공유 및 소셜 기능 통합
- 광고 및 수익화 시스템 구현
- 분석 및 사용자 피드백 시스템 구현

## 설치 및 실행

1. 저장소 클론
   ```
   git clone https://github.com/username/spot-difference-game.git
   cd spot-difference-game
   ```

2. 의존성 설치
   ```
   npm install
   ```

3. 개발 서버 시작
   ```
   npm start
   ```

4. 브라우저에서 열기
   ```
   http://localhost:3000
   ```

## 작업 관리

프로젝트의 작업은 task-master를 통해 관리됩니다:

1. 작업 목록 확인
   ```
   task-master list
   ```

2. 작업 상세 정보 확인
   ```
   task-master show [task-id]
   ```

3. 작업 상태 업데이트
   ```
   task-master update [task-id] --status=[status]
   ```

## 기여 방법

1. Fork 저장소
2. 기능 브랜치 생성 (`git checkout -b feature/amazing-feature`)
3. 변경 사항 커밋 (`git commit -m 'Add amazing feature'`)
4. 브랜치 푸시 (`git push origin feature/amazing-feature`)
5. Pull Request 열기

## 라이선스

MIT License

## 기여자

- 개발자 이름 - [GitHub](https://github.com/username)