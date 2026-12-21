import ctypes as c,sys,time
x=c.CDLL('libX11.so.6');t=c.CDLL('libXtst.so.6')
x.XOpenDisplay.restype=c.c_void_p
d=c.c_void_p(x.XOpenDisplay(None))
keys=[x.XKeysymToKeycode(d,x.XStringToKeysym(k.encode())) for k in ['Control_L','Shift_L',sys.argv[1]]]
for state,seq in [(1,keys),(0,keys[::-1])]:
 for k in seq:
  t.XTestFakeKeyEvent(d,k,state,0); x.XFlush(d);time.sleep(.035)
