/** 테스트 도구(레벨 올리기·아이템 받기)를 보일지: 사이트에서는 보이고, 스토어 앱(build:app)에서는 저절로 빠진다 */
export const TEST_TOOLS = import.meta.env.MODE !== 'app';
