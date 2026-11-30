(() => {
  'use strict';

  const categories = {
    Stillness: '静观',
    Street: '街头',
    Architecture: '建筑',
    Landscape: '风景',
    Abstract: '抽象'
  };

  const photos = {
    p01: ['午后的锦鲤', '池水像撒开的彩纸，每条鱼都搅动着自己的水纹。'],
    p02: ['金色拱门', '熟悉的招牌立在安静的公园里，四周是雨后的树叶和空荡的小路。'],
    p03: ['岩蔷薇', '白色小花彼此簇拥，中间留出一点绿色。'],
    p04: ['俯瞰瓦顶', '从高处俯瞰，林间层叠的灰瓦屋顶成了图案。'],
    p05: ['水乡', '一条水道穿过白墙与青山，倒映着整片天空。'],
    p06: ['三点四十分发车', '站台上的陌生人沿着同一条线走，各有各的去处。'],
    p07: ['速度', '列车窗外的景色被拉长，最后只剩下速度。'],
    p08: ['琥珀镜片', '阳光穿过湿玻璃，眩光本身成了画面。'],
    p09: ['六点钟', '三道人影倚在栏杆上，看天色从校园上方慢慢暗下去。'],
    p10: ['红色拱廊', '浅色墙面衬着层叠的红色拱架，拱廊压缩成平面的图形。'],
    p11: ['独立', '林线之上一棵树，在空白的天空里只剩黑色轮廓。'],
    p12: ['阴天的南京', '厚云压在玄武湖上，城市天际线成了远处的地平线。'],
    p13: ['尾流', '船身推开的水纹，有一秒像大理石。'],
    p14: ['拼色山坡', '秋色一块一块爬上了山坡。'],
    p15: ['中庭', '慢快门留下了商场的建筑线条，经过的人化成模糊的影子。'],
    p16: ['下午五点，上坡', '一个人沿石坡往上走，斜阳落在旁边的墙上。'],
    p17: ['港湾', '渡轮从高楼之间驶过，一只黄色浮标留在近处。'],
    p18: ['影子的几何', '斜阳掠过石板，在建筑立面上画出几何形的光影。']
  };

  function localizePhoto(photo) {
    const [title, description] = photos[photo.id] || [photo.title, photo.desc];
    const pick = window.SiteLanguage.pick;
    return {
      title: pick(title, photo.title),
      desc: pick(description, photo.desc),
      category: pick(categories[photo.cat] || photo.cat, photo.cat)
    };
  }

  window.PortfolioCopy = { localizePhoto };
})();
