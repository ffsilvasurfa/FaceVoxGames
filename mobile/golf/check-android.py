"""Install the app on the running emulator, press "How to play", allow the microphone and camera, and check the
game is really on screen with face tracking loaded. Leaves screenshots and the phone's log in check/."""
import os, re, subprocess, sys, time

APP = 'uk.co.thinkmakeplay.golftrial'
os.makedirs('check', exist_ok=True)

def adb(*a, **k):
    return subprocess.run(['adb', *a], check=k.get('check', True), capture_output=True).stdout

def shot(name):
    open(f'check/{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p'))

def tap(words, wait=60):
    """Tap the first thing on screen whose text matches, as a person would."""
    end = time.time() + wait
    while time.time() < end:
        adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
        ui = adb('shell', 'cat', '/sdcard/ui.xml', check=False).decode('utf8', 'replace')
        for node in re.findall(r'<node [^>]*>', ui):
            label = ' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"', node))
            if re.search(words, label, re.I):
                x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
                adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
                return label
        time.sleep(1)
    return None

ok = True
def need(what, good):
    global ok
    print(('ok    ' if good else 'FAIL  ') + what)
    ok = ok and bool(good)

adb('install', '-r', 'aah-golf-trial.apk')
adb('logcat', '-c')
adb('shell', 'svc', 'wifi', 'disable'); adb('shell', 'svc', 'data', 'disable')  # it must play with no internet
adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity')
time.sleep(8)
shot('1-start')
need('"How to play" button', tap('How to play'))
for i in (1, 2):
    need(f'permission question {i}', tap('While using the app', 20))
    time.sleep(1)
time.sleep(25)
shot('2-demo')
need('exit button', tap('Stop and go back'))
time.sleep(2)
need('info button', tap('About this game'))
time.sleep(2)
shot('3-phone-check')
adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
ui = adb('shell', 'cat', '/sdcard/ui.xml').decode('utf8', 'replace')
line = re.search(r'Phone check: [^"]*', ui)
print(line and line.group(0))
need('phone check line', line)
need('camera and face tracking', line and not re.search('Camera off|did not start', line.group(0)))
log = adb('logcat', '-d').decode('utf8', 'replace')
open('check/log.txt', 'w').write(log)
print('\n'.join([l for l in log.splitlines() if 'Capacitor/Console' in l][-30:]))
sys.exit(0 if ok else 1)
