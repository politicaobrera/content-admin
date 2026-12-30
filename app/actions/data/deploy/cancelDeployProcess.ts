'use server'

import { iResponseOne } from "@/app/types/responses";

const ghtoken = process.env.GITHUB_TOKEN;
const owner = process.env.GITHUB_OWNER;
const repo = process.env.GITHUB_REPO;

const cancelDeployProcess = async function (runId: number):Promise<iResponseOne<any>> {
  console.log(`cancelando deploy run numero: ${runId}`)
  try {
    const response:any = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/actions/runs/${runId}/cancel`,
      {
        headers: {
          Authorization: `Bearer ${ghtoken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        method: 'POST',
        cache: 'no-store',
      }
    );

    // GitHub responde 202 (Accepted) -- la cancelación es async del lado de GitHub,
    // no instantánea, por eso el polling de ViewDeployInProgress sigue viendo el run
    // como en curso un rato más hasta que termina de cancelarse
    if(!response.ok) {
      console.log(`Error al cancelar el run de deploy numero: ${runId} (${response.status}): ${response.statusText}`)
      return {
        error: {
          status: response.status,
          statusText: response.statusText,
          message: `Error al cancelar el run de deploy numero: ${runId} (${response.status}): ${response.statusText}`,
        },
      }
    }

    return {
      data: "OK"
    }
  } catch (error) {
    console.log(error)
    return {
      error: {
        status: 500,
        statusText: "Server Error",
        message: error as string,
      },
    }
  }
}

export default cancelDeployProcess
