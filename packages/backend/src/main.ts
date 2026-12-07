import express, { type Request, type Response } from 'express';

const PORT = 3000;
const app = express();
app.disable('x-powered-by');

app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`);
});
