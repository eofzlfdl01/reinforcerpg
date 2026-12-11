# 어둠의 강화 (가제)

모바일 핵앤슬래시 액션 RPG. 기준 문서: [GAME_DESIGN.md](GAME_DESIGN.md)

- 플레이: https://eofzlfdl01.github.io/reinforcerpg/
- main 브랜치에 push하면 GitHub Actions가 자동으로 빌드·배포한다.

## 폴더 구조
- `src/data/` 모든 수치 (확률, 드랍률, 스킬 피해, 몹 능력치). 밸런스 조정은 여기서만.
- `src/core/` 화면과 무관한 계산 (전투, 드랍, 맵 생성, 길찾기, 리젠)
- `src/render/` 그래픽 (지금은 코드로 그린 도형. 나중에 에셋으로 교체)
- `src/entities/` 플레이어, 몬스터, 바닥 아이템
- `src/scenes/` 게임 화면 (필드, UI)
- `// [ONLINE]` 주석: 나중에 온라인화할 때 손댈 곳

## 개발
```
npm install
npm run dev     # 로컬 실행
npm test        # 계산 로직 테스트
npm run build   # 배포용 빌드
```
폰 앱 만들기: [docs/앱_만들기.md](docs/앱_만들기.md)

PC 조작: WASD 이동, J/Space 공격, K L U I 스킬 1~4번, M 메뉴, 1 2 물약
