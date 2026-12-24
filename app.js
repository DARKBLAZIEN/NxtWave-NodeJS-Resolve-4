const express = require('express')
const app = express()
app.use(express.json())

const {format} = require('date-fns')
const path = require('path')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

const formatDate = date => {
  if (typeof date !== 'string') return null

  const parts = date.split('-')
  if (parts.length !== 3) return null

  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])

  const newDate = new Date(year, month - 1, day)

  if (
    newDate.getFullYear() !== year ||
    newDate.getMonth() !== month - 1 ||
    newDate.getDate() !== day
  ) {
    return null
  }

  return format(newDate, 'yyyy-MM-dd')
}

let db

const initializeDatabaseConnection = async () => {
  try {
    db = await open({
      filename: path.join(__dirname, './todoApplication.db'),
      driver: sqlite3.Database,
    })
  } catch (err) {
    console.log(`Database Connection falied : ${err}`)
  }
}

app.get('/todos/', async (request, response) => {
  const {
    status = '',
    priority = '',
    search_q = '',
    category = '',
  } = request.query
  let totalQuery = `
  SELECT * FROM TODO WHERE status like '%${status}%'
  AND priority like '%${priority}%'
  AND todo like '%${search_q}%'
  AND category like '%${category}%'; 
  `
  let dbResponse = await db.all(totalQuery)
  response.send(dbResponse)
})

app.get('/todos/:todoId', async (request, response) => {
  const {todoId} = request.params
  let dbQuery = `
  SELECT * FROM TODO WHERE id = ${todoId}
  `
  const todoEvent = await db.get(dbQuery)
  response.send(todoEvent)
})

app.get('/agenda/', async (request, response) => {
  const {date} = request.query
  const newDate = formatDate(date)

  if (!newDate) {
    return response.status(400).send('Invalid Due Date')
  }
  let dbQuery = `
  SELECT id,todo,category,priority,status,due_date as dueDate FROM TODO
  WHERE dueDate = '${newDate}';
  `
  const todoEvents = await db.all(dbQuery)
  response.send(todoEvents)
})

app.post('/todos/', async (reqeust, response) => {
  const {id, todo, category, priority, status, dueDate} = reqeust.body
  const formattedDate = formatDate(dueDate)

  if (!formattedDate) {
    return response.status(400).send('Invalid Due Date')
  }
  let dbQuery = `
  INSERT INTO todo(id, todo,category,priority,status,due_date)
  values ('${id}','${todo}','${category}','${priority}',"${status}",'${formattedDate}');
  `
  const addTodo = await db.run(dbQuery)
  response.send('Todo Successfully Added')
})

app.put('/todos/:todoId', async (reqeust, response) => {
  const {todoId} = reqeust.params
  let dbQuery1 = `
  SELECT * FROM TODO WHERE id = ${todoId};
  `
  let responseMsg = ''
  const oldTodo = await db.get(dbQuery1)
  const {
    todo = `${oldTodo.todo}`,
    category = `${oldTodo.category}`,
    priority = `${oldTodo.priority}`,
    status = `${oldTodo.status}`,
    dueDate = `${oldTodo.due_date}`,
  } = reqeust.body
  const formattedDate = formatDate(dueDate)

  if (!formattedDate) {
    return response.status(400).send('Invalid Due Date')
  }
  if (oldTodo.todo !== todo) {
    responseMsg = `Todo Updated`
  }
  if (oldTodo.status !== `${status}`) {
    responseMsg = `Status Updated`
  }
  if (oldTodo.category !== `${category}`) responseMsg = `Category Updated`
  if (oldTodo.due_date !== `${formattedDate}`) responseMsg = `Due Date Updated`

  let dbQuery = `
  UPDATE  todo set todo = '${todo}',category = '${category}',
  priority = '${priority}',status = '${status}',due_date = '${formattedDate}'
  WHERE id = ${todoId};
  `
  const addTodo = await db.run(dbQuery)
  response.send(responseMsg)
})

app.delete('/todos/:todoId/', async (request, response) => {
  const {todoId} = request.params
  let dbQuery = `
  DELETE
  FROM TODO
  WHERE id = ${todoId};
  `
  await db.run(dbQuery)
  response.send('Todo Deleted')
})

const dbReady = initializeDatabaseConnection()

app.use(async (request, response, next) => {
  await dbReady
  next()
})

module.exports = app
