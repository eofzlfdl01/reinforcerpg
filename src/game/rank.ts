// 순위를 게임에 연결 (규칙 core/rank, 주고받기 save/rank)

import { firestoreRank } from '../save/rankApi';
import { RankBoard } from '../save/rank';
import { Cloud, mem } from './cloud';
import { Game } from './state';

export const Rank = new RankBoard(firestoreRank, { save: () => Game.save, persist: () => void Game.persist(), who: () => Cloud.who() }, mem);
