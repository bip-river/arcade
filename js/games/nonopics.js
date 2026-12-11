// Nonograms: the pictures, drawn for this game. Every one is checked (tests/nonograms.test.mjs,
// tools/nonograms/check.mjs) to be solvable one row or column at a time, so it has one answer
// and never needs a guess.
//
// A picture is rows of letters, one per square: '.' is empty, any other letter is a filled
// square in that thread colour (THREADS). The puzzle only asks which squares are filled; the
// colours are what the player reveals.

export const THREADS = {
  r: '#b8322a', m: '#7d2430', o: '#d9772b', y: '#e3b23c', Y: '#f2d77a', g: '#4f8a3c', G: '#2f5a2a',
  l: '#8db35a', b: '#3a6ea5', B: '#24365c', c: '#6fa8c7', p: '#d9798a', v: '#7a5a9a', n: '#7a4f2c',
  N: '#4a3020', k: '#2a2623', w: '#f6f1e4', s: '#8b8b86', S: '#5d5f63', t: '#c9a26b',
};

export const CHAPTERS = [
  { id: 'garden', name: 'Garden', pics: [
    { name: 'Leaf', rows: ['...gg', '..ggg', '.gGgg', 'gGgg.', 'G....'] },
    { name: 'Tulip', rows: ['r.r.r', 'rrrrr', '.rrr.', '..g..', '.ggg.'] },
    { name: 'Cherries', rows: ['...G.', '..G.G', '.G..G', 'rr.rr', 'rr.rr'] },
    { name: 'Sprout', rows: ['...gg', 'gg.gg', '.g.g.', '..g..', '.nnn.'] },
    { name: 'Mushroom', rows: ['.rrr.', 'rwrrr', 'rrrwr', '..t..', '.ttt.'] },
    { name: 'Watering can', rows: [
      '..........', '...sss....', '..s...s...', '.sssssss.s', '.sssssssss',
      '.ssssssss.', '.sssssss..', '.sssssss..', '.sssssss..', '..sssss...'] },
    { name: 'Sunflower', rows: [
      '...yyyy...', '..yynnyy..', '.yynnnnyy.', '.ynnnnnny.', '.yynnnnyy.',
      '..yynnyy..', '...yyyy...', '....g.....', '.gg.g.gg..', '..ggggg...'] },
    { name: 'Butterfly', rows: [
      '.k......k.', '..k....k..', 'vvv.kk.vvv', 'vpvvkkvvpv', 'vvvvkkvvvv',
      '.vvvkkvvv.', '..vvkkvv..', '.vpvkkvpv.', '.vvv..vvv.', '..v....v..'] },
    { name: 'Carrot', rows: [
      '......g.g.', '.....gg.g.', '......ggg.', '.....ooo..', '....oooo..',
      '...oooo...', '..ooooo...', '.ooo......', '.oo.......', 'o.........'] },
    { name: 'Bird', rows: [
      '..........', '..nn......', '.nknn.....', 'oonnn.....', '..nnnnnnn.',
      '..nnnnnnnn', '...nnnnnn.', '....nnnn..', '.....y.y..', '....yy.yy.'] },
    { name: 'Flower pot', rows: [
      '.pp...pp..', 'pyyp.pyyp.', '.pp...pp..', '..g...g...', '...g.g....',
      '....g.....', '.oooooooo.', '..oooooo..', '..oooooo..', '...oooo...'] },
    { name: 'Rabbit', rows: [
      '...............', '...ss.....ss...', '...sps...sps...', '...sps...sps...', '....sps.sps....',
      '....ssssss.....', '...ssssssss....', '...skssssks....', '...ssssssss....', '....sssssss....',
      '.....spps......', '...ssssssss....', '..ssssssssss...', '..ssssssssss.ww', '...ss....ss..ww'] },
    { name: 'Apple tree', rows: [
      '.....ggggg.....', '...ggggggggg...', '..ggrgggggrgg..', '.ggggggggggggg.', '.gggggrggggggg.',
      'gggggggggrggggg', 'ggrggggggggggg.', '.gggggggggggg..', '..ggggggggrg...', '....gggggg.....',
      '......nnn......', '......nnn......', '......nnn......', '.....nnnnn.....', 'llllnnnnnnnllll'] },
    { name: 'Snail', rows: [
      '...............', '...............', '.....nnnnn.....', '....nn...nn....', '...nn.nnn.nn...',
      '...n.nn.nn.n...', '...n.n..n.n.k.k', '...n.n.nn.n..k.', '...n..nn..n.tt.', '....nn...nn.ttt',
      '..tttnnnnnttttt', '.ttttttttttttt.', '...............', '...............', '...............'] },
    { name: 'Bee', rows: [
      '.....cc..cc....', '....c..cc..c...', '....c..cc..c...', '.....cc..cc....', '......yyyy.....',
      '....kyyyyyyk...', '...kkkkkkkkkk..', '...yyyyyyyyyy..', '..kkkkkkkkkkkk.', '..yyyyyyyyyyyy.',
      '...kkkkkkkkkk..', '....yyyyyyyy...', '.....kkkkkk....', '.......kk......', '........k......'] },
  ] },
  { id: 'harbour', name: 'Harbor', pics: [
    { name: 'Anchor', rows: ['..s..', '.sss.', '..s..', 's.s.s', '.sss.'] },
    { name: 'Fish', rows: ['.....', '.bb.b', 'b.bbb', '.bb.b', '.....'] },
    { name: 'Wave', rows: ['..bb.', '.b..b', 'b..b.', 'b...b', 'bbbbb'] },
    { name: 'Flag', rows: ['nrrr.', 'nrrrr', 'nrrr.', 'n....', 'n....'] },
    { name: 'Bucket', rows: ['.sss.', 's...s', 'rrrrr', 'rrrrr', '.rrr.'] },
    { name: 'Sailboat', rows: [
      '....n.....', '....nr....', '....nrr...', '....nrrr..', '....nrrrr.',
      '....n.....', 'BBBBBBBBBB', '.BBBBBBBB.', '..BBBBBB..', 'c.cc.cc.cc'] },
    { name: 'Lighthouse', rows: [
      '....kk....', '...yyyy...', '..kkkkkk..', '...rrrr...', '...wwww...',
      '...rrrr...', '..wwwwww..', '..rrrrrr..', '.wwwwwwww.', 'ssssssssss'] },
    { name: 'Crab', rows: [
      'r.r....r.r', 'rr......rr', '.r.k..k.r.', '..rrrrrr..', '.rrrrrrrr.',
      'rrrrrrrrrr', '.rrrrrrrr.', 'r.r.rr.r.r', 'r..r..r..r', '..........'] },
    { name: 'Gull', rows: [
      '..........', '..........', '.ss....ss.', 'sssw..wsss', '...www.ww.',
      '....wwwk..', '.....wwwoo', '......ww..', '..........', '..........'] },
    { name: 'Shell', rows: [
      '....tt....', '..tttttt..', '.tt.tt.tt.', 'ttt.tt.ttt', 'tt.ttt.ttt',
      'tt.tt.t.tt', '.tttttttt.', '..t.tt.t..', '...tttt...', '....tt....'] },
    { name: 'Rowboat', rows: [
      '..........', '..........', '..........', '..n.......', '...n......',
      'nnnnnnnnnn', '.nnnnnnnn.', '..nnnnnnn.', 'c..c..c..c', '.cc.cc.cc.'] },
    { name: 'Whale', rows: [
      '...........c...', '.........c.c.c.', '..........ccc..', '.....BBBBBBB...', '...BBBBBBBBBBB.',
      '..BBBBBBBBBBBBB', '.BBkBBBBBBBBBBB', '.BBBBBBBBBBBBB.', 'BwwwwBBBBBBBB..', 'BwwwwwwwBBBB..B',
      '.wwwwwwwwBBB.BB', '..wwwwwwwwBBBB.', '...........BB..', 'c.cc.cc.cc.cc.c', '.c..c..c..c..c.'] },
    { name: 'Ship in a bottle', rows: [
      '.....nnnn......', '......ss.......', '......ss.......', '...sssssss.....', '...s......s....',
      '...s..n...s....', '..s..wnw...s...', '..s.wwnww..s...', '..s.wwnwww.s...', '..s..nnnn..s...',
      '..sBBBBBBBBs...', '..s.BBBBBB.s...', '..sccccccccs...', '...ssssssss....', '...............'] },
    { name: 'Octopus', rows: [
      '.....vvvvv.....', '...vvvvvvvvv...', '..vvvvvvvvvvv..', '..vvwkvvvwkvv..', '..vvwkvvvwkvv..',
      '..vvvvvvvvvvv..', '...vvvvvvvvv...', '...v.vv.vv.v...', '..v.vv..v..v...', '.v..v..vv..v...',
      '.vv.v...v...v..', '.vv..v..vv...v.', '..vv..v..vv..v.', '..v..v...v..v..', '.v...v..v...v..'] },
    { name: 'Harbor', rows: [
      '...............', '..y............', '.yyy...........', '..y.....n......', '........nw.....',
      '........nww....', '........nwww...', '.ss.....nwwww..', '.ss..n..n......', '.ssssss.BBBBBB.',
      'nnnnnnn..BBBB..', 'nnnnnnncccccccc', '.n...n.c.c.c.c.', '.n...n.cccccccc', 'ccccccc........'] },
  ] },
  { id: 'kitchen', name: 'Kitchen', pics: [
    { name: 'Cup', rows: ['.....', 'bbbb.', 'bbbbb', 'bbbb.', '.bb..'] },
    { name: 'Egg', rows: ['.ww..', 'wwww.', 'wyyw.', 'wyyww', '.www.'] },
    { name: 'Spoon', rows: ['.sss.', '.sss.', '..s..', '..s..', '..s..'] },
    { name: 'Pear', rows: ['..n..', '.ll..', '.lll.', 'lllll', '.lll.'] },
    { name: 'Lemon', rows: ['.....', '.yyy.', 'yyyyy', '.yyyg', '.....'] },
    { name: 'Teapot', rows: [
      '....yy....', '...bbbb...', '..bbbbbb..', 'b.bbbbbbbB', 'bbbbbbbb.B',
      '.bbbbbbbBB', '..bbbbbbB.', '..bbbbbb..', '...bbbb...', '..BBBBBB..'] },
    { name: 'Cupcake', rows: [
      '....r.....', '...ppp....', '..ppppp...', '.ppppppp..', 'ppppppppp.',
      '.ttttttt..', '.t.t.t.t..', '.ttttttt..', '..t.t.t...', '..ttttt...'] },
    { name: 'Whisk', rows: [
      '...ss.....', '..s..s....', '.s.ss.s...', '.s.ss.s...', '.s.ss.s...',
      '..s..s....', '...ss.....', '...nn.....', '...nn.....', '...nn.....'] },
    { name: 'Pie', rows: [
      '..........', '..........', '...ttttt..', '.tt.t.t.tt', 'tt.t.t.t.t',
      'tttttttttt', 'mmmmmmmmmm', '.ssssssss.', '..ssssss..', '..........'] },
    { name: 'Bread', rows: [
      '..........', '..tttttt..', '.tt.tt.tt.', 'ttttttttt.', 'tt.tt.ttt.',
      'ttttttttt.', '.tttttttt.', '..........', 'nnnnnnnnnn', '..........'] },
    { name: 'Saucepan', rows: [
      '..........', '..........', '...ss.....', '.ssssss...', 'ssssssssnn',
      '.sssssss.n', '.ssssss...', '.ssssss...', '.ssssss...', '..ssss....'] },
    { name: 'Coffee pot', rows: [
      '......kk.......', '....SSSSSS.....', '...SSSSSSSS....', '...SS....SS....', '..SSSSSSSSSSkk.',
      '.SSSSSSSSSSS.k.', 'SSS.SSSSSSSS..k', 'S...SSSSSSSS..k', 'S...SSSSSSSS..k', '....SSSSSSSS.k.',
      '....SSSSSSSSk..', '....SSSSSSSS...', '.....SSSSSS....', '....ssssssss...', '...............'] },
    { name: 'Strawberry', rows: [
      '......g........', '...gg.g.gg.....', '....ggggg......', '..rrgggggrr....', '.rrrrrrrrrrr...',
      '.rryrrryrrrr...', 'rrrrrrrrryrrr..', 'rryrrryrrrrrr..', '.rrrrrrrrrryr..', '.rrryrrryrrr...',
      '..rrrrrrrrr....', '...rryrrrr.....', '....rrrrr......', '.....rrr.......', '......r........'] },
    { name: 'Jam jar', rows: [
      '...wrwrwrwr....', '...rwrwrwrw....', '..sssssssss....', '...s.....s.....', '..s.......s....',
      '..smmmmmmms....', '..smmwwwmms....', '..smwmmmwms....', '..smwmmmwms....', '..smmwwwmms....',
      '..smmmmmmms....', '..smmmmmmms....', '...sssssss.....', '...............', '...............'] },
    { name: 'Pineapple', rows: [
      '.....g...g.....', '...g..g.g..g...', '....gggggg.....', '.....ggggg.....', '......ggg......',
      '....yyyyyyy....', '...yynyyynyy...', '...yyynynyyy...', '...ynyyynyyy...', '...yyynynyyy...',
      '...yynyyynyy...', '...yyynynyyy...', '....ynyyyny....', '.....yyyyy.....', '...............'] },
  ] },
  { id: 'night', name: 'Night', pics: [
    { name: 'Moon', rows: ['yyy..', 'yy...', 'yy...', 'yy...', '.yy..'] },
    { name: 'Star', rows: ['..y..', '..y..', 'yyyyy', '.yyy.', '.y.y.'] },
    { name: 'Candle', rows: ['..o..', '..y..', '.www.', '.www.', 'sssss'] },
    { name: 'Owl', rows: ['n...n', 'nnnnn', 'y.n.y', 'nnnnn', '.nnn.'] },
    { name: 'Key', rows: ['.yyy.', 'y...y', '.yyy.', '..y..', '..yy.'] },
    { name: 'Lantern', rows: [
      '....kk....', '...k..k...', '..kkkkkk..', '..k.yy.k..', '..kyyyyk..',
      '..kyooyk..', '..kyooyk..', '..kyyyyk..', '..kkkkkk..', '...kkkk...'] },
    { name: 'Cat on a roof', rows: [
      '.....y....', '...k..k...', '...kkkk...', '...kykyk..', '...kkkk...',
      '..kkkkk...', '..kkkkkk..', '.k.kkkkk..', 'mmmmmmmmmm', 'mm.mm.mm.m'] },
    { name: 'Bat', rows: [
      'k........k', 'k...kk...k', 'kk..kk..kk', 'kkkkkkkkkk', 'kkkkkkkkkk',
      '.kk.kk.kk.', '..k....k..', '..........', '..........', '..........'] },
    { name: 'Telescope', rows: [
      '..........', '.......B..', '.....BBBB.', 'B.BBBBBBBB', 'BBBBBBBBB.',
      'B.BBBBB...', '...nnnn...', '..nn..nn..', '..n....n..', '.n......n.'] },
    { name: 'Crescent and stars', rows: [
      '...yyy..y.', '.yyy....y.', '.yy.......', '.yy.......', 'yy........',
      'yy.....y..', '.yy.......', '.yyy...yy.', '..yyyyyy..', '...yyyy...'] },
    { name: 'Hourglass', rows: [
      'nnnnnnnnnn', '.s......s.', '.syyyyyys.', '..syyyys..', '...syys...',
      '...s.ys...', '..s..y.s..', '.s..yyy.s.', '.syyyyyys.', 'nnnnnnnnnn'] },
    { name: 'Fox asleep', rows: [
      '...............', '...............', '...............', '.......oo......', '......oooo.....',
      '.....oooooo....', '....oooooooo...', '...ooooooooooo.', '..oo.oooooooooo', '.oooooooooowwoo',
      'ooookooooowwwo.', 'oooooooooooww..', '.ooooooooooo...', '..wwwwwwwww....', '...............'] },
    { name: 'Owl on a branch', rows: [
      '..n.........n..', '...nn.....nn...', '...nnnnnnnnn...', '..nnwwnnnwwnn..', '..nwkwnnnwkwn..',
      '..nnwwnonwwnn..', '..nnnnnonnnnn..', '..nntnnnnntnn..', '..nnttnnnttnn..', '..nnnttnttnnn..',
      '...nnnttnnnn...', '....nnnnnnn....', '.....y...y.....', 'NNNNNNNNNNNNNNN', '..........NN...'] },
    { name: 'Campfire', rows: [
      '.......r.......', '......ro.......', '.....rro.r.....', '.....roor......', '....rrooorr....',
      '....rooyoor....', '...rrooyyorr...', '...rooyyyoor...', '...roooyyoor...', '....rooooor....',
      '.nn..rrrrr..nn.', '..nnn.....nnn..', '....nnnnnnn....', '..nnn.....nnn..', '.nn.........nn.'] },
    { name: 'Night sky', rows: [
      '..y............', '.yyy...........', '..y.....w...y..', '.w..........yy.', '.w..........y..',
      '...............', '..w.....y......', '..w....yyy...w.', '.w.y...yy......', '..yyy..........',
      '...y......w..w.', '...............', 'G...GG.....G...', 'GG.GGGG...GGG.G', 'GGGGGGGGGGGGGGG'] },
  ] },
];
