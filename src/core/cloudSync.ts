// 이 기기 저장과 서버 저장 중 어느 쪽을 쓸지 정하는 규칙 (유저 결정: 되도록 묻지 않고 알아서, 두 기기에서 따로 진행했을 때만 물어봄). 순수 로직.
// rev = 서버 저장이 바뀔 때마다 달라지는 표. 이 기기가 마지막으로 맞춘 rev 를 기억해 두면 누가 앞서 있는지 알 수 있다.

/** 이 기기가 어느 계정의 어느 서버 저장까지 맞췄는지 */
export interface CloudLink {
  uid: string;
  rev: string | null;
  /** 그 뒤로 이 기기에서 더 진행함 (아직 서버에 안 올림) */
  dirty: boolean;
  /** 마지막으로 맞춘 내용의 도장 */
  seal?: string;
  /** 보냈는데 답을 못 받은 내용의 도장 (서버에 이게 있으면 내가 올린 것) */
  tried?: string;
}

export interface ServerInfo {
  rev: string;
  seal: string;
  version: number;
}

/** same = 이미 같음 / upload = 이 기기 것을 올림 / download = 서버 것을 받음 / ask = 둘 다 진행됨 / newer = 이 게임이 옛 버전이라 서버 저장을 못 읽음 */
export type SyncAct = 'same' | 'upload' | 'download' | 'ask' | 'newer';

export function decideSync(uid: string, link: CloudLink | null, local: { has: boolean; seal: string }, server: ServerInfo | null, version: number): SyncAct {
  const own = link?.uid === uid;
  if (!server) {
    if (!local.has) return 'same';
    // 다른 계정으로 하던 캐릭터를 말없이 옮기지 않음
    return link && !own ? 'ask' : 'upload';
  }
  if (server.version > version) return 'newer';
  if (server.seal === local.seal) return 'same';
  // 저장은 했어도 내용이 마지막으로 맞춘 것과 같으면 더 진행한 게 아님
  const dirty = !!link?.dirty && local.seal !== link.seal;
  const mine = !!link && own && (server.rev === link.rev || (!!link.tried && server.seal === link.tried));
  if (mine && !dirty) return 'same';
  // 이 기기가 비었으면 언제나 받음 (폰이 저장을 지웠을 때 빈 저장이 서버 것을 덮지 않게)
  if (!local.has) return 'download';
  if (mine) return 'upload';
  return own && !dirty ? 'download' : 'ask';
}
