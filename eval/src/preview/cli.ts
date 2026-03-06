import { parseArgs } from 'util';
import { startServer } from './server.ts';

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '3456' },
    output: { type: 'string', default: './output' },
    open: { type: 'string', default: 'true' },
  },
  strict: false,
});

startServer({
  port: parseInt(String(values.port ?? '3456'), 10),
  outputDir: String(values.output ?? './output'),
  open: String(values.open) !== 'false',
});
