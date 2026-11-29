t=open('template.html').read()
for k,f in [('SIM','sim.js'),('NETLIST','netlist.js'),('EXAMPLES','examples.js'),('GUITAR','guitar.js'),('BLOCKSDATA','blocks_data.js'),('MAIN','main.js'),('BLOCKSUI','blocks_ui.js'),('SAVEUI','save_ui.js'),('AMPS','amps.js'),('PANEL','panel.js'),('PRINT','print.js'),('RTUI','rt_ui.js'),('RIFFED','riff_ed.js'),('PLAYERS','players.js')]:
    t=t.replace('/*'+k+'*/',open(f).read())
open('pedal-bench.html','w').write(t)
print(len(t))
