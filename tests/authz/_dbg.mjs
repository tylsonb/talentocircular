import { Amplify } from 'aws-amplify';
import { signIn, signOut } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const outputs = JSON.parse(readFileSync('amplify_outputs.json', 'utf8'));
const aws = (a) => execFileSync('aws', ['--profile','tbellodev','--region','us-east-2',...a], {encoding:'utf8'});
const awsJ = (a) => JSON.parse(aws([...a,'--output','json']));
const pool = outputs.auth.user_pool_id;
const email = `dbg${Date.now()}@example.com`, pw = 'TestPass1234';
aws(['cognito-idp','admin-create-user','--user-pool-id',pool,'--username',email,'--user-attributes',`Name=email,Value=${email}`,'Name=email_verified,Value=true','--message-action','SUPPRESS']);
aws(['cognito-idp','admin-set-user-password','--user-pool-id',pool,'--username',email,'--password',pw,'--permanent']);
aws(['cognito-idp','admin-add-user-to-group','--user-pool-id',pool,'--username',email,'--group-name','USER']);
const sub = awsJ(['cognito-idp','admin-get-user','--user-pool-id',pool,'--username',email]).UserAttributes.find(a=>a.Name==='sub').Value;
const tables = awsJ(['dynamodb','list-tables']).TableNames;
const usersT = tables.find(t=>t.startsWith('Users-'));
const now = new Date().toISOString();
aws(['dynamodb','put-item','--table-name',usersT,'--item',JSON.stringify({id:{S:sub},cognitoSub:{S:sub},firstName:{S:'T'},lastName:{S:'A'},displayName:{S:'dbg'},email:{S:email},countryCode:{S:'CL'},status:{S:'ACTIVE'},profileCompleted:{BOOL:true},ratingCount:{N:'0'},ratingSum:{N:'0'},fulfillmentSum:{N:'0'},communicationSum:{N:'0'},completedExchanges:{N:'0'},version:{N:'1'},createdAt:{S:now},updatedAt:{S:now},__typename:{S:'Users'}})]);
Amplify.configure(outputs);
await signIn({username:email,password:pw});
const c = generateClient({authMode:'userPool'});
try { console.log('PING:', JSON.stringify(await c.queries.ping(), null, 1)); } catch(e) { console.log('PING threw', String(e)); }
try { console.log('CMP:', JSON.stringify(await c.mutations.createMyProfile({displayName:'x',firstName:'x',lastName:'y'}), null, 1)); } catch(e) { console.log('CMP threw', String(e)); }
await signOut();
aws(['cognito-idp','admin-delete-user','--user-pool-id',pool,'--username',email]);
aws(['dynamodb','delete-item','--table-name',usersT,'--key',JSON.stringify({id:{S:sub}})]);
