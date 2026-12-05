"""Adds slide transitions and build animations to a pptxgenjs deck (it can write neither).

Convention: a shape whose objectName starts with "aN_" (N = 1, 2, ...) fades in at build step N.
Steps play automatically after the slide appears, STEP_MS apart, so the speaker never has to click a build.
Usage: python3 animate.py deck.pptx
"""
import re, sys, zipfile, shutil, os

STEP_MS, FADE_MS = 420, 450
TRANSITION = '<p:transition spd="med"><p:fade/></p:transition>'


def effect(cid, spid, delay, first):
    node = "afterEffect" if first else "withEffect"
    return (f'<p:par><p:cTn id="{cid}" fill="hold"><p:stCondLst><p:cond delay="{delay}"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{cid + 1}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="{node}">'
            f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:set><p:cBhvr><p:cTn id="{cid + 2}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
            f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
            f'<p:to><p:strVal val="visible"/></p:to></p:set>'
            f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{cid + 3}" dur="{FADE_MS}"/>'
            f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
            f'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')


def timing(steps):
    cid, inner = 3, []
    for i, (_, ids) in enumerate(steps):
        for j, spid in enumerate(ids):
            inner.append(effect(cid, spid, i * STEP_MS, i == 0 and j == 0)); cid += 4
    return ('<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
            '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
            f'<p:par><p:cTn id="{cid}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>'
            '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
            + "".join(inner) +
            '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn>'
            '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
            '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>'
            '</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')


def process(xml):
    steps = {}
    for m in re.finditer(r'<p:cNvPr id="(\d+)" name="a(\d+)_[^"]*"', xml):
        steps.setdefault(int(m.group(2)), []).append(m.group(1))
    xml = re.sub(r'<p:transition.*?</p:transition>|<p:timing>.*?</p:timing>', "", xml, flags=re.S)
    add = TRANSITION + (timing(sorted(steps.items())) if steps else "")
    # Schema order inside p:sld: cSld, clrMapOvr, transition, timing, extLst.
    if "<p:clrMapOvr" in xml:
        xml = re.sub(r'(<p:clrMapOvr>.*?</p:clrMapOvr>|<p:clrMapOvr/>)', lambda m: m.group(1) + add, xml, count=1, flags=re.S)
    else:
        xml = xml.replace("</p:cSld>", "</p:cSld>" + add, 1)
    return xml, sum(len(v) for v in steps.values())


if __name__ == "__main__":
    src = sys.argv[1]; tmp = src + ".tmp"
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if re.fullmatch(r"ppt/slides/slide\d+\.xml", item.filename):
                xml, n = process(data.decode("utf-8")); data = xml.encode("utf-8")
                print(f"{item.filename}: {n} animated shapes")
            zout.writestr(item, data)
    shutil.move(tmp, src)
