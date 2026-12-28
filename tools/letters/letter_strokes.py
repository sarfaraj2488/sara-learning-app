# Hand-set writing strokes on the centre line of the letters (Noto Sans Bengali 400 / Andika 400 at 520 px, see tools/build_books.py).
# Each letter: list of strokes in writing order; a stroke is one or more smooth runs of points (a new run = a corner).
# Bengali: body first, then the upright line (danri) from top to bottom, the top line (matra) last, left to right.
CURL=[(212,150),(200,128),(222,101),(262,98),(298,125),(313,180),(306,230),(275,260),(215,269),(150,254),(103,210),(74,150),(58,108)]
dy=lambda P,d:[(x,y+d) for x,y in P]
STROKES={
'অ':[[CURL],[[(309,232),(345,252),(385,290),(412,304)]],[[(413,32),(413,316)]],[[(30,32),(470,32)]]],
'আ':[[dy(CURL,34)],[[(309,266),(345,286),(385,324),(412,338)]],[[(413,66),(413,350)]],[[(550,66),(550,350)]],[[(28,66),(610,66)]]],
'ক':[[[(252,92),(200,103),(130,138),(64,177)],[(64,177),(120,210),(185,250),(252,308)]],[[(254,32),(254,316)]],[[(254,92),(305,96),(350,120),(384,165),(388,205),(362,224),(342,206)]],[[(30,32),(425,32)]]],
'A':[[[(176,32),(26,372)]],[[(176,32),(327,372)]],[[(86,267),(267,267)]]],
'B':[[[(42,32),(42,367)]],[[(42,33),(135,33),(188,55),(212,100),(190,155),(135,188)],[(135,188),(50,188)],[(50,188),(145,188),(205,212),(236,277),(210,335),(150,366),(42,367)]]],
}
def smooth(P):
    d=f'M{P[0][0]:.1f} {P[0][1]:.1f}'
    if len(P)==2: return d+f' L{P[1][0]:.1f} {P[1][1]:.1f}'
    Q=[P[0]]+P+[P[-1]]
    for i in range(1,len(Q)-2):
        a,b,c,e=Q[i-1:i+3]; d+=f' C{b[0]+(c[0]-a[0])/6:.1f} {b[1]+(c[1]-a[1])/6:.1f} {c[0]-(e[0]-b[0])/6:.1f} {c[1]-(e[1]-b[1])/6:.1f} {c[0]:.1f} {c[1]:.1f}'
    return d
def paths(ch,k=1,ox=0,oy=0): # one path per stroke, scaled into place
    out=[]
    for runs in STROKES[ch]:
        R=[[(x*k+ox,y*k+oy) for x,y in r] for r in runs]; d=smooth(R[0])
        for r in R[1:]: s=smooth(r); d+=' '+s[s.index(' ',s.index(' ')+1)+1:]
        out.append(d)
    return out
