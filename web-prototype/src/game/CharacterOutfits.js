// CharacterOutfits.js - Taiwanese Character Styling & Wardrobe System
import * as THREE from 'three';

export const CHARACTER_OUTFITS = {
  courier: {
    id: 'courier',
    name: '經典外送騎士',
    subtitle: 'Taiwan Delivery Courier',
    icon: '🛵',
    desc: '青空防風夾克 ｜ 復古翡翠安全帽 ｜ 高辨識反光背心 ｜ 專業保溫大箱',
    tag: '跑單首選',
    colors: {
      jacket: 0x0284c7,     // 青空外送藍
      pants: 0x334155,      // 深藍丹寧牛仔
      helmet: 0x10b981,     // 復古祖母綠 3/4
      shoes: 0x0f172a,      // 黑色防滑運動鞋
      sole: 0xf8fafc,       // 純白鞋底
      backpack: 0x0f766e,   // 墨綠外送保溫大箱
      accent: 0xfacc15,     // 亮黃夜間反光條
      visor: 0x1e293b       // 煙燻半透明護目鏡
    }
  },
  hypebeast: {
    id: 'hypebeast',
    name: '西門町山道猴',
    subtitle: 'Ximending Hypebeast',
    icon: '🧢',
    desc: '螢光粉黑潮流衛衣 ｜ 消光黑全罩安全帽 ｜ 束口工裝褲 ｜ 炫彩電鍍鏡片',
    tag: '極限壓車',
    colors: {
      jacket: 0xec4899,     // 螢光霓虹粉黑拼接
      pants: 0x111827,      // 曜石黑工裝褲
      helmet: 0x18181b,     // 消光黑全罩帽
      shoes: 0xd946ef,      // 螢光潮流球鞋
      sole: 0x00f0ff,       // 霓虹青色氣墊
      backpack: 0x3b82f6,   // 潮牌單肩斜背包
      accent: 0x00f0ff,     // 賽博青色飾條
      visor: 0xf43f5e       // 炫彩電鍍紅鏡片
    }
  },
  taiwan_uncle: {
    id: 'taiwan_uncle',
    name: '正宗藍白拖阿北',
    subtitle: 'Classic Taiwan Uncle',
    icon: '🩴',
    desc: '台味透氣白汗衫 ｜ 經典金黃西瓜皮 ｜ 卡其五分短褲 ｜ 正港藍白拖鞋',
    tag: '巷弄霸主',
    colors: {
      jacket: 0xf8fafc,     // 潔白棉質汗衫
      pants: 0xb45309,      // 卡其休閒短褲
      helmet: 0xeab308,     // 經典金黃復古西瓜皮帽
      shoes: 0x2563eb,      // 正宗台灣藍鞋面
      sole: 0xffffff,       // 白底經典藍白拖
      backpack: 0x15803d,   // 傳統茄芷袋條紋綠
      accent: 0xd97706,     // 金黃復古標線
      visor: 0x94a3b8       // 簡易防風護目片
    }
  },
  tech_engineer: {
    id: 'tech_engineer',
    name: '竹科/內科工程師',
    subtitle: 'Hsinchu Tech Engineer',
    icon: '💻',
    desc: '深藍格紋休閒襯衫 ｜ 識別證掛繩 ｜ 炭灰抗皺西裝褲 ｜ 雙肩筆電包',
    tag: '加班趕單',
    colors: {
      jacket: 0x2563eb,     // 科技深藍襯衫
      pants: 0x475569,      // 炭灰抗皺商務長褲
      helmet: 0x64748b,     // 典雅消光銀灰安全帽
      shoes: 0x3f3f46,      // 商務健走皮鞋
      sole: 0x18181b,       // 黑色耐磨鞋底
      backpack: 0x1e293b,   // 科技防潑水筆電包
      accent: 0x38bdf8,     // 識別證亮青色掛繩
      visor: 0x0f172a       // 現代極簡鏡片
    }
  },
  temple_rider: {
    id: 'temple_rider',
    name: '宮廟陣頭戰將',
    subtitle: 'Temple Fair Palanquin Rider',
    icon: '🚩',
    desc: '大紅金龍刺繡戰袍 ｜ 黑色武術功夫燈籠褲 ｜ 媽祖金符平安紅頭盔',
    tag: '神明護體',
    colors: {
      jacket: 0xdc2626,     // 宮廟大紅刺繡戰袍
      pants: 0x0a0a0a,      // 黑色武術功夫褲
      helmet: 0xb91c1c,     // 媽祖金符紅頭盔
      shoes: 0x7f1d1d,      // 功夫布鞋
      sole: 0xfef08a,       // 金黃色滾邊底
      backpack: 0xb45309,   // 刺繡隨身香火令包
      accent: 0xfacc15,     // 金黃龍紋刺繡飾條
      visor: 0xca8a04       // 金色神光護目片
    }
  }
};

export function getOutfit(id) {
  return CHARACTER_OUTFITS[id] || CHARACTER_OUTFITS.courier;
}

/**
 * Apply outfit styling to the mounted rider on the scooter.
 */
export function applyMountedRiderOutfit(riderMesh, outfitId) {
  if (!riderMesh) return;
  const outfit = getOutfit(outfitId);
  const c = outfit.colors;

  riderMesh.traverse((child) => {
    if (child.userData?.outfitOnly) {
      child.visible = child.userData.outfitOnly === outfit.id;
    }
    if (child.userData?.isStandardShoe) {
      child.visible = outfit.id !== 'taiwan_uncle';
    }
    if (!child.isMesh) return;
    const partType = child.userData?.partType;
    if (!partType) return;

    if (partType === 'jacket') {
      child.material = new THREE.MeshStandardMaterial({ color: c.jacket, roughness: 0.75 });
    } else if (partType === 'pants') {
      const useSkin = outfit.id === 'taiwan_uncle' && child.userData?.isLowerLeg;
      child.material = new THREE.MeshStandardMaterial({
        color: useSkin ? 0xf5cda8 : c.pants,
        roughness: useSkin ? 0.55 : 0.85
      });
    } else if (partType === 'helmet') {
      child.material = new THREE.MeshStandardMaterial({ color: c.helmet, roughness: 0.3, metalness: 0.1 });
    } else if (partType === 'shoes') {
      child.material = new THREE.MeshStandardMaterial({ color: c.shoes, roughness: 0.6 });
    } else if (partType === 'sole') {
      child.material = new THREE.MeshBasicMaterial({ color: c.sole });
    } else if (partType === 'accent') {
      child.material = new THREE.MeshBasicMaterial({ color: c.accent });
    } else if (partType === 'backpack') {
      child.material = new THREE.MeshStandardMaterial({ color: c.backpack, roughness: 0.6 });
    } else if (partType === 'visor') {
      child.material = new THREE.MeshStandardMaterial({
        color: c.visor,
        transparent: true,
        opacity: 0.68,
        roughness: 0.1
      });
    }
  });
}

/**
 * Apply outfit styling to the on-foot pedestrian character.
 */
export function applyWalkingRiderOutfit(footRiderMesh, outfitId) {
  if (!footRiderMesh) return;
  const outfit = getOutfit(outfitId);
  const c = outfit.colors;

  footRiderMesh.traverse((child) => {
    if (child.userData?.outfitOnly) {
      child.visible = child.userData.outfitOnly === outfit.id;
    }
    if (child.userData?.isStandardShoe) {
      child.visible = outfit.id !== 'taiwan_uncle';
    }
    if (!child.isMesh) return;
    const partType = child.userData?.partType;
    if (!partType) return;

    if (partType === 'jacket') {
      child.material = new THREE.MeshStandardMaterial({ color: c.jacket, roughness: 0.65 });
    } else if (partType === 'pants') {
      const useSkin = outfit.id === 'taiwan_uncle' && child.userData?.isLowerLeg;
      child.material = new THREE.MeshStandardMaterial({
        color: useSkin ? 0xf5cda8 : c.pants,
        roughness: useSkin ? 0.55 : 0.8
      });
    } else if (partType === 'helmet') {
      child.material = new THREE.MeshStandardMaterial({ color: c.helmet, roughness: 0.3, metalness: 0.1 });
    } else if (partType === 'shoes') {
      child.material = new THREE.MeshStandardMaterial({ color: c.shoes, roughness: 0.5 });
    } else if (partType === 'sole') {
      child.material = new THREE.MeshBasicMaterial({ color: c.sole });
    } else if (partType === 'accent') {
      child.material = new THREE.MeshBasicMaterial({ color: c.accent });
    } else if (partType === 'backpack') {
      child.material = new THREE.MeshStandardMaterial({ color: c.backpack, roughness: 0.55 });
    } else if (partType === 'visor') {
      child.material = new THREE.MeshStandardMaterial({
        color: c.visor,
        transparent: true,
        opacity: 0.65,
        roughness: 0.1
      });
    }
  });
}
