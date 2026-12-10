// 그리기 순서(깊이). 서 있는 물체는 화면 y값을 깊이로 쓴다 (깊이 정렬).

export const LAYER = {
  ground: -100000,
  decor: -90000,
  decal: -85000, // 핏자국, 균열
  corpse: -80000,
  shadow: -70000,
  // 0 ~ 수천: 서 있는 물체 (나무, 캐릭터, 몹) = 화면 y
  fog: 100000,
  darkness: 200000,
  glowOverDark: 210000, // 어둠 위에 보이는 빛나는 것 (강화석 반짝임)
  label: 300000, // 아이템 이름 라벨
  damageText: 310000,
};
