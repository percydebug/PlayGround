import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = resolve(project, 'dist')
const html = String.raw`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#101510">
  <title>The Wood Below — Preview</title>
  <style>
    :root{color-scheme:dark;--ink:#f3ead6;--muted:#a9aa91;--gold:#e4b75d;--red:#bd5949;--green:#253c2c}
    *{box-sizing:border-box}html{min-width:320px;background:#101510}body{margin:0;min-height:100vh;color:var(--ink);font:500 16px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:radial-gradient(ellipse at 50% 42%,#26372b 0,#151f19 36%,#101510 73%);overflow-x:hidden}
    body:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.12;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.32'/%3E%3C/svg%3E")}
    .shell{position:relative;display:grid;grid-template-columns:minmax(320px, .92fr) minmax(390px,1.08fr);align-items:center;gap:4vw;width:min(1120px,100%);min-height:100svh;margin:auto;padding:7vh 6vw}
    .copy{position:relative;z-index:2}.eyebrow{display:flex;align-items:center;gap:10px;color:var(--gold);font-size:11px;font-weight:800;letter-spacing:.23em;text-transform:uppercase}.eyebrow:before{content:"";width:23px;height:1px;background:var(--gold)}
    h1{max-width:600px;margin:18px 0 16px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(48px,7vw,88px);font-weight:500;line-height:.92;letter-spacing:-.055em;text-wrap:balance}h1 span{display:block;color:var(--gold);font-style:italic}
    .lede{max-width:430px;color:#c4c2b0;font-size:clamp(15px,1.65vw,18px);line-height:1.75}.actions{display:flex;align-items:center;gap:17px;margin-top:30px}.enter{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 24px;border:1px solid #e8c673;border-radius:4px;background:linear-gradient(135deg,#d9ae5a,#a9653e);box-shadow:0 8px 30px #c3893a38;color:#1b1a13;font-weight:850;letter-spacing:.1em;text-transform:uppercase}.hint{color:var(--muted);font-size:12px}.status{display:flex;align-items:center;gap:9px;margin-top:31px;color:#a6ac98;font-size:11px;letter-spacing:.13em;text-transform:uppercase}.status i{width:7px;height:7px;border-radius:50%;background:#90bd75;box-shadow:0 0 13px #90bd75}
    .art{position:relative;display:grid;place-items:center;min-height:540px;perspective:900px}.moon{position:absolute;top:8%;right:13%;width:78px;aspect-ratio:1;border-radius:50%;background:#e8c77d;box-shadow:0 0 70px #ddb65a58;opacity:.78}.halo{position:absolute;width:min(35vw,410px);aspect-ratio:1;border:1px solid #dcb6604a;border-radius:50%;box-shadow:0 0 0 28px #dcb6600b,0 0 0 55px #dcb66008;transform:rotateX(68deg) rotateZ(-13deg)}
    .shrine{position:relative;display:grid;place-items:center;width:224px;height:286px;transform:rotateY(-11deg) rotateX(5deg);filter:drop-shadow(0 26px 34px #000b)}.stone{position:absolute;bottom:0;width:190px;height:73px;background:linear-gradient(150deg,#596046,#313a2d 56%,#1b241d);clip-path:polygon(15% 0,85% 0,100% 80%,88% 100%,8% 94%,0 28%);border-top:2px solid #b49a5b}.slab{position:absolute;bottom:62px;width:144px;height:125px;background:linear-gradient(100deg,#53543e,#343c2d 55%,#20281e);clip-path:polygon(15% 0,82% 0,100% 14%,92% 100%,5% 95%,0 17%);border-top:2px solid #a48b54}.slab:after{content:"✦";position:absolute;inset:28px 0 auto;text-align:center;color:#e4b75d;font-size:36px;text-shadow:0 0 20px #ecb447}.crown{position:absolute;bottom:174px;width:124px;height:74px;background:linear-gradient(150deg,#a84f3e,#71382e 60%,#422820);clip-path:polygon(0 28%,24% 38%,27% 0,46% 31%,58% 0,67% 36%,100% 17%,82% 83%,69% 100%,31% 100%,14% 79%);filter:drop-shadow(0 0 25px #c6553550)}
    .flame{position:absolute;bottom:174px;width:38px;height:61px;border-radius:55% 45% 60% 40%;background:#ffdf8a;transform:rotate(8deg);box-shadow:0 0 24px 12px #f0983d66,0 0 90px 40px #d7693440;animation:flicker 2.4s ease-in-out infinite alternate}.flame:after{content:"";position:absolute;inset:14px 11px 3px;border-radius:50%;background:#fff5cb;filter:blur(2px)}
    .roots{position:absolute;bottom:3%;width:100%;height:100px;background:radial-gradient(ellipse at 50% 20%,#90794733,transparent 58%)}.root{position:absolute;bottom:10%;width:43%;height:80px;border-bottom:1px solid #897b5066}.root.left{left:0;transform:rotate(8deg)}.root.right{right:0;transform:rotate(-8deg)}.caption{position:absolute;bottom:3%;color:#979a83;font-size:10px;letter-spacing:.2em;text-transform:uppercase}.firefly{position:absolute;width:4px;height:4px;border-radius:50%;background:#f2ca78;box-shadow:0 0 12px 3px #f2ca7855;animation:drift 5s ease-in-out infinite alternate}.f1{top:29%;left:18%}.f2{top:56%;right:9%;animation-delay:-2s}.f3{top:73%;left:13%;animation-delay:-1s}.f4{top:18%;left:63%;animation-delay:-3.5s}
    @keyframes flicker{to{transform:rotate(-5deg) scale(.92);opacity:.83}}@keyframes drift{to{transform:translate(12px,-17px);opacity:.35}}
    @media(max-width:760px){.shell{grid-template-columns:1fr;gap:0;min-height:100svh;padding:46px 25px 26px}.copy{grid-row:1}.art{grid-row:2;min-height:340px;margin-top:-8px}.moon{top:3%;right:16%;width:53px}.halo{width:min(72vw,330px)}.shrine{transform:scale(.79) rotateY(-11deg) rotateX(5deg)}.caption{bottom:1%}h1{font-size:clamp(51px,14vw,72px);margin-top:13px}.lede{max-width:390px;font-size:15px}.actions{margin-top:23px}.status{margin-top:19px}.hint{max-width:110px;line-height:1.35}}
    @media(max-height:700px) and (min-width:761px){.shell{padding-top:4vh;padding-bottom:4vh}.art{min-height:440px}.shrine{transform:scale(.85) rotateY(-11deg) rotateX(5deg)}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important}}
  </style>
</head>
<body>
  <main class="shell" data-rendered="true" aria-label="The Wood Below preview">
    <section class="copy">
      <div class="eyebrow">A small roguelite preview</div>
      <h1>The Wood <span>Below</span></h1>
      <p class="lede">Follow the ember-light into an old, listening forest. A quiet shrine marks the beginning of the descent.</p>
      <div class="actions"><span class="enter" role="img" aria-label="Preview ready">Preview ready</span><span class="hint">A world taking shape<br>one vow at a time</span></div>
      <div class="status"><i aria-hidden="true"></i> Local build is rendered</div>
    </section>
    <section class="art" aria-label="A glowing forest shrine illustration">
      <div class="moon"></div><div class="halo"></div><div class="roots"><span class="root left"></span><span class="root right"></span></div>
      <div class="shrine" aria-hidden="true"><div class="stone"></div><div class="slab"></div><div class="crown"></div><div class="flame"></div></div>
      <i class="firefly f1"></i><i class="firefly f2"></i><i class="firefly f3"></i><i class="firefly f4"></i><div class="caption">The old grove · beneath the boughs</div>
    </section>
  </main>
</body>
</html>
`

await mkdir(output, { recursive: true })
await writeFile(resolve(output, 'index.html'), html)
console.log(`Built static preview at ${output}`)
